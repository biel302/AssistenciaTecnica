-- Quem trabalha na loja, o que cada um pode, e como entra: por link, sem e-mail automático.
create type public.papel as enum ('dono', 'funcionario');
-- Até aqui só entrava quem criou a loja.
alter table public.membros
  add column papel public.papel not null default 'dono',
  -- Quem sai continua aqui: o nome aparece no histórico do que a pessoa fez.
  add column removido_em timestamptz,
  add column deixou_de_ser_dono_em timestamptz,
  add constraint nome_curto check (length(nome) <= 80);
alter table public.membros alter column papel drop default;
create trigger nunca_apagar before delete or truncate on public.membros
  for each statement execute function privado.proibir_alteracao();

create or replace function privado.minhas_lojas() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select loja_id from public.membros where usuario_id = (select auth.uid()) and removido_em is null
$$;
create function privado.minhas_lojas_como_dono() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select loja_id from public.membros
    where usuario_id = (select auth.uid()) and removido_em is null and papel = 'dono'
$$;
grant execute on function privado.minhas_lojas_como_dono() to authenticated;

create function privado.exigir_dono(p_loja_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_loja(p_loja_id);
  if p_loja_id not in (select privado.minhas_lojas_como_dono()) then
    raise exception 'so_o_dono' using errcode = '42501';
  end if;
end $$;

-- Quem libera lojas novas. Entra só por SQL, no painel do banco.
create table privado.administradores (usuario_id uuid primary key references auth.users (id));
create function privado.sou_administrador() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from privado.administradores where usuario_id = (select auth.uid()))
$$;
grant execute on function privado.sou_administrador() to authenticated;
create function public.sou_administrador() returns boolean
language sql stable set search_path = '' as 'select privado.sou_administrador()';
create function privado.exigir_administrador() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not privado.sou_administrador() then
    raise exception 'so_o_administrador' using errcode = '42501';
  end if;
end $$;

drop policy "mudar os dados das próprias lojas" on public.lojas;
create policy "o dono muda os dados da loja" on public.lojas for update to authenticated
  using (id in (select privado.minhas_lojas_como_dono()))
  with check (id in (select privado.minhas_lojas_como_dono()));

-- Convites e links de senha. Fora da API: o token só existe no link, aqui fica o hash.
create type privado.finalidade_do_link as enum ('equipe', 'loja_nova', 'nova_senha');
create table privado.links (
  id uuid primary key default gen_random_uuid(),
  finalidade privado.finalidade_do_link not null,
  -- Em 'loja_nova', a loja que nasceu do convite.
  loja_id uuid references public.lojas (id),
  alvo_id uuid,
  hash bytea not null unique,
  criado_por uuid not null references auth.users (id),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  usado_por uuid references auth.users (id),
  usado_em timestamptz,
  cancelado_em timestamptz,
  contas_criadas smallint not null default 0 constraint contas_por_convite check (contas_criadas <= 10),
  foreign key (loja_id, alvo_id) references public.membros (loja_id, usuario_id),
  check ((usado_por is null) = (usado_em is null)),
  check (case finalidade
    when 'equipe' then loja_id is not null and alvo_id is null
    when 'loja_nova' then (loja_id is null) = (usado_em is null) and alvo_id is null
    else loja_id is not null and alvo_id is not null end)
);
create index on privado.links (loja_id);

create function privado.hash_do_token(p_token text) returns bytea
language sql immutable set search_path = '' as $$ select sha256(convert_to(p_token, 'UTF8')) $$;

-- Vale ao criar e de novo ao usar: quem emitiu pode ter saído da equipe nesse meio tempo.
create function privado.emissor_pode(p_link privado.links) returns boolean
language sql stable set search_path = '' as $$
  select case p_link.finalidade
    when 'loja_nova' then exists (select from privado.administradores where usuario_id = p_link.criado_por)
    when 'equipe' then exists (select from public.membros m
      where m.loja_id = p_link.loja_id and m.usuario_id = p_link.criado_por
        and m.papel = 'dono' and m.removido_em is null)
    -- Trocar a senha é assumir a conta. O dono só troca a de funcionário que não tem acesso
    -- a mais nada: nem a outra loja, nem à administração. E que não era dono há pouco: senão
    -- bastaria rebaixar outro dono para entrar no lugar dele.
    else not exists (select from privado.administradores where usuario_id = p_link.alvo_id)
      and exists (select from public.membros a where a.loja_id = p_link.loja_id
        and a.usuario_id = p_link.alvo_id and a.removido_em is null
        and (exists (select from privado.administradores where usuario_id = p_link.criado_por)
          or (a.papel = 'funcionario'
            and coalesce(a.deixou_de_ser_dono_em < now() - interval '30 days', true)
            and not exists (select from public.membros o where o.usuario_id = a.usuario_id
              and o.loja_id <> a.loja_id and o.removido_em is null)
            and exists (select from public.membros e where e.loja_id = a.loja_id
              and e.usuario_id = p_link.criado_por and e.papel = 'dono' and e.removido_em is null))))
  end
$$;

create function privado.criar_link(
  p_finalidade privado.finalidade_do_link, p_loja_id uuid, p_alvo_id uuid, p_validade interval
) returns text
language plpgsql set search_path = '' as $$
declare
  -- Dois uuid aleatórios: 244 bits.
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into privado.links (finalidade, loja_id, alvo_id, hash, criado_por, expira_em)
    values (p_finalidade, p_loja_id, p_alvo_id, privado.hash_do_token(v_token), auth.uid(), now() + p_validade);
  return v_token;
end $$;

-- Trava o link: usado duas vezes ao mesmo tempo, só um passa.
create function privado.ler_link(p_token text) returns privado.links
language plpgsql set search_path = '' as $$
declare
  v_link privado.links;
begin
  select * into v_link from privado.links where hash = privado.hash_do_token(p_token) for update;
  if not found then
    raise exception 'link_invalido';
  end if;
  return v_link;
end $$;

create function privado.exigir_link_valido(p_link privado.links, variadic p_finalidades privado.finalidade_do_link[])
returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_link.finalidade <> all (p_finalidades) then
    raise exception 'link_invalido';
  end if;
  if p_link.usado_em is not null then
    raise exception 'link_ja_usado';
  end if;
  if p_link.cancelado_em is not null or p_link.expira_em < now() or not privado.emissor_pode(p_link) then
    raise exception 'link_vencido';
  end if;
end $$;

create function public.criar_convite(p_loja_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_dono(p_loja_id);
  return privado.criar_link('equipe', p_loja_id, null, '7 days');
end $$;

create function public.criar_convite_de_loja() returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_administrador();
  return privado.criar_link('loja_nova', null, null, '7 days');
end $$;

create function public.gerar_link_de_senha(p_loja_id uuid, p_usuario_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
begin
  if not privado.sou_administrador() then
    perform privado.exigir_dono(p_loja_id);
  end if;
  -- A trava põe em fila dois pedidos para a mesma pessoa: o link novo substitui os anteriores.
  perform from public.membros where loja_id = p_loja_id and usuario_id = p_usuario_id for update;
  if not found then
    raise exception 'membro_nao_encontrado';
  end if;
  update privado.links set cancelado_em = now()
    where finalidade = 'nova_senha' and alvo_id = p_usuario_id and usado_em is null and cancelado_em is null;
  v_token := privado.criar_link('nova_senha', p_loja_id, p_usuario_id, '24 hours');
  if not privado.emissor_pode(privado.ler_link(v_token)) then
    raise exception 'senha_fora_do_alcance';
  end if;
  return v_token;
end $$;

create function public.cancelar_link(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links;
begin
  select * into v_link from privado.links where id = p_id for update;
  if v_link.loja_id is null then
    perform privado.exigir_administrador();
  else
    perform privado.exigir_dono(v_link.loja_id);
  end if;
  update privado.links set cancelado_em = now() where id = p_id and usado_em is null and cancelado_em is null;
  if not found then
    raise exception 'link_ja_usado';
  end if;
end $$;

-- Os convites em aberto e, por 30 dias, as senhas trocadas por link: quem gera um link
-- desses consegue entrar no lugar da pessoa, então isso fica à vista.
create function public.links_da_equipe(p_loja_id uuid)
returns table (id uuid, para_nome text, por_nome text, criado_em timestamptz, expira_em timestamptz, usado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_dono(p_loja_id);
  return query
    select k.id, a.nome, coalesce(m.nome, 'Administração'), k.criado_em, k.expira_em, k.usado_em
    from privado.links k
    left join public.membros a on a.loja_id = k.loja_id and a.usuario_id = k.alvo_id
    left join public.membros m on m.loja_id = k.loja_id and m.usuario_id = k.criado_por
    where k.loja_id = p_loja_id and k.finalidade <> 'loja_nova' and k.cancelado_em is null and (
      (k.usado_em is null and k.expira_em > now() and privado.emissor_pode(k))
      or (k.finalidade = 'nova_senha' and k.usado_em > now() - interval '30 days'))
    order by k.criado_em desc;
end $$;

create function public.convites_de_loja() returns table (id uuid, criado_em timestamptz, expira_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_administrador();
  return query select k.id, k.criado_em, k.expira_em from privado.links k
    where k.finalidade = 'loja_nova' and k.usado_em is null and k.cancelado_em is null and k.expira_em > now()
    order by k.criado_em desc;
end $$;

-- Só o que identifica a loja e o dono: o administrador não vê clientes, OS nem caixa.
create function public.lojas_da_plataforma()
returns table (loja_id uuid, loja_nome text, criada_em timestamptz, dono_id uuid, dono_nome text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_administrador();
  return query select l.id, l.nome, l.criada_em, m.usuario_id, m.nome from public.lojas l
    left join public.membros m on m.loja_id = l.id and m.papel = 'dono' and m.removido_em is null
    order by l.criada_em desc, m.nome;
end $$;

-- Sempre como funcionário: um link que vaze não entrega a loja. O dono promove depois.
create function public.aceitar_convite(p_token text, p_nome text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links := privado.ler_link(p_token);
begin
  -- Repetir depois de uma resposta perdida leva à mesma loja.
  if v_link.finalidade <> 'equipe' or v_link.usado_por is distinct from auth.uid() then
    -- Quem está tirando da equipe o dono que convidou termina antes de o convite ser conferido.
    perform from public.lojas where id = v_link.loja_id for key share;
    perform privado.exigir_link_valido(v_link, 'equipe');
    if v_link.loja_id in (select privado.minhas_lojas()) then
      raise exception 'ja_participa';
    end if;
    insert into public.membros (loja_id, usuario_id, nome, papel)
      values (v_link.loja_id, auth.uid(), btrim(p_nome), 'funcionario')
      -- Quem volta mantém o nome: ele assina o que a pessoa já fez.
      on conflict (loja_id, usuario_id) do update
        set papel = 'funcionario', removido_em = null;
    update privado.links set usado_por = auth.uid(), usado_em = now() where id = v_link.id;
  end if;
  perform privado.exigir_loja(v_link.loja_id);
  return v_link.loja_id;
end $$;

-- A de dois argumentos aceitava qualquer usuário: seria a porta dos fundos dos convites.
drop function public.criar_loja(text, text);
create function public.criar_loja(p_nome text, p_seu_nome text, p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links := privado.ler_link(p_token);
  v_id uuid;
begin
  if v_link.finalidade = 'loja_nova' and v_link.usado_por = auth.uid() then
    v_id := v_link.loja_id;
  else
    perform privado.exigir_link_valido(v_link, 'loja_nova');
    insert into public.lojas (nome) values (btrim(p_nome)) returning id into v_id;
    insert into public.membros (loja_id, usuario_id, nome, papel) values (v_id, auth.uid(), btrim(p_seu_nome), 'dono');
    update privado.links set usado_por = auth.uid(), usado_em = now(), loja_id = v_id where id = v_link.id;
  end if;
  perform privado.exigir_loja(v_id);
  return v_id;
end $$;

create function privado.exigir_que_sobre_dono(p_loja_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if not exists (select from public.membros
    where loja_id = p_loja_id and papel = 'dono' and removido_em is null) then
    raise exception 'loja_sem_dono';
  end if;
end $$;

create function public.mudar_papel(p_loja_id uuid, p_usuario_id uuid, p_papel public.papel) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_dono(p_loja_id);
  -- Dois donos tirando um ao outro: a trava põe os pedidos em fila, e quem esperou é
  -- conferido de novo, porque pode ter deixado de ser dono enquanto esperava.
  perform from public.lojas where id = p_loja_id for update;
  perform privado.exigir_dono(p_loja_id);
  update public.membros set papel = p_papel,
      deixou_de_ser_dono_em = case when papel = 'dono' and p_papel <> 'dono' then now() else deixou_de_ser_dono_em end
    where loja_id = p_loja_id and usuario_id = p_usuario_id and removido_em is null;
  if not found then
    raise exception 'membro_nao_encontrado';
  end if;
  perform privado.exigir_que_sobre_dono(p_loja_id);
end $$;

create function public.remover_membro(p_loja_id uuid, p_usuario_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_dono(p_loja_id);
  perform from public.lojas where id = p_loja_id for update;
  perform privado.exigir_dono(p_loja_id); -- de novo, como em mudar_papel
  update public.membros set removido_em = now(),
      deixou_de_ser_dono_em = case when papel = 'dono' then now() else deixou_de_ser_dono_em end
    where loja_id = p_loja_id and usuario_id = p_usuario_id and removido_em is null;
  if not found then
    raise exception 'membro_nao_encontrado';
  end if;
  perform privado.exigir_que_sobre_dono(p_loja_id);
end $$;

grant execute on function public.sou_administrador, public.criar_convite, public.criar_convite_de_loja,
  public.gerar_link_de_senha, public.cancelar_link, public.links_da_equipe, public.convites_de_loja,
  public.lojas_da_plataforma, public.aceitar_convite, public.criar_loja, public.mudar_papel,
  public.remover_membro to authenticated;

-- As três de baixo são só da função "acesso" (supabase/functions), que atende quem ainda não entrou.
create function public.conferir_link(p_token text) returns table (finalidade text, loja_nome text, pessoa_nome text)
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links := privado.ler_link(p_token);
begin
  perform privado.exigir_link_valido(v_link, 'equipe', 'loja_nova', 'nova_senha');
  return query select v_link.finalidade::text,
    (select nome from public.lojas where id = v_link.loja_id),
    (select nome from public.membros m where m.loja_id = v_link.loja_id and m.usuario_id = v_link.alvo_id);
end $$;

-- Um convite não vira fábrica de contas: há um teto de tentativas.
create function public.reservar_conta(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links := privado.ler_link(p_token);
begin
  perform privado.exigir_link_valido(v_link, 'equipe', 'loja_nova');
  update privado.links set contas_criadas = contas_criadas + 1 where id = v_link.id;
exception when check_violation then
  raise exception 'link_vencido';
end $$;

create function public.consumir_link_de_senha(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links := privado.ler_link(p_token);
begin
  perform privado.exigir_link_valido(v_link, 'nova_senha');
  update privado.links set usado_por = v_link.alvo_id, usado_em = now() where id = v_link.id;
  return v_link.alvo_id;
end $$;
revoke execute on function public.conferir_link, public.reservar_conta, public.consumir_link_de_senha
  from public, anon, authenticated;
grant execute on function public.conferir_link, public.reservar_conta, public.consumir_link_de_senha to service_role;

-- Estornar desfaz dinheiro já registrado.
create or replace function public.estornar_lancamento(p_loja_id uuid, p_lancamento_id uuid, p_motivo text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  original public.lancamentos;
  v_id uuid;
begin
  perform privado.exigir_dono(p_loja_id);
  select * into original from public.lancamentos where id = p_lancamento_id and loja_id = p_loja_id;
  if not found then
    raise exception 'lancamento_nao_encontrado';
  end if;
  insert into public.lancamentos (loja_id, caixa_id, tipo, forma, valor_centavos, motivo, estorna_id)
    values (p_loja_id, privado.caixa_aberto(p_loja_id), 'estorno', original.forma,
      -original.valor_centavos, p_motivo, original.id)
    on conflict (estorna_id) do nothing returning id into v_id;
  if v_id is null then
    raise exception 'lancamento_ja_estornado';
  end if;
  return v_id;
end $$;
