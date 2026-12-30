-- A hierarquia é uma escada: cada papel pode tudo o que o de baixo pode.
--   dono       dados da loja, papéis, gerentes, senha da equipe
--   gerente    estornar, dar baixa, convidar e remover atendentes e técnicos
--   atendente  abrir e entregar OS, clientes, notas, receber e caixa
--   tecnico    situação, checklist, fotos, peças e serviços das OS
create function privado.minhas_lojas_desde(p_minimo public.papel) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select loja_id from public.membros
    where usuario_id = (select auth.uid()) and removido_em is null and papel <= p_minimo
$$;
grant execute on function privado.minhas_lojas_desde(public.papel) to authenticated;

create function privado.exigir_papel(p_loja_id uuid, p_minimo public.papel) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_loja(p_loja_id);
  if p_loja_id in (select privado.minhas_lojas_desde(p_minimo)) then
    return;
  end if;
  case p_minimo
    when 'atendente' then raise exception 'so_o_atendimento' using errcode = '42501';
    when 'gerente' then raise exception 'so_a_gerencia' using errcode = '42501';
    else raise exception 'so_o_dono' using errcode = '42501';
  end case;
end $$;

-- Um caminho só para o dono.
create or replace function privado.exigir_dono(p_loja_id uuid) returns void
language sql stable set search_path = '' as $$ select privado.exigir_papel(p_loja_id, 'dono') $$;
alter policy "o dono muda os dados da loja" on public.lojas
  using (id in (select privado.minhas_lojas_desde('dono')))
  with check (id in (select privado.minhas_lojas_desde('dono')));
drop function privado.minhas_lojas_como_dono();

-- Quem convida, cancela o convite e remove alguém deste papel.
create function privado.quem_cuida_de(p_papel public.papel) returns public.papel
language sql immutable set search_path = '' as $$
  select case when p_papel > 'gerente' then 'gerente' else 'dono' end::public.papel
$$;

-- Troca só a porta de cada função; o resto do corpo fica como está nas migrações de origem.
-- Para mudar uma delas depois, parta do que está no banco (pg_get_functiondef), e não daquele texto.
do $$
declare
  v record;
  v_antes text;
begin
  for v in
    select nome, 'perform privado.exigir_loja(p_loja_id);' as de,
        'perform privado.exigir_papel(p_loja_id, ''atendente'');' as para
      from unnest(array['abrir_caixa', 'lancar_no_caixa', 'fechar_caixa', 'receber_os', 'abrir_os',
        'corrigir_cliente', 'registrar_retirada_os', 'registrar_nota_os', 'remover_nota_os']) as nome
    union all
    select nome, 'perform privado.exigir_dono(p_loja_id);', 'perform privado.exigir_papel(p_loja_id, ''gerente'');'
      from unnest(array['estornar_lancamento', 'baixar_saldo_os']) as nome
    union all values
      -- O técnico muda a situação, menos entregar.
      ('mudar_situacao_os', 'perform privado.exigir_loja(p_loja_id);',
        'perform privado.exigir_papel(p_loja_id, case when p_para = ''entregue'' then ''atendente'' else ''tecnico'' end::public.papel);'),
      -- O técnico corrige o aparelho; o cadastro do cliente é do atendimento.
      ('corrigir_os', 'perform privado.exigir_loja(p_loja_id);',
        'perform privado.exigir_papel(p_loja_id, case when p_cliente_nome is null and p_cliente_telefone is null then ''tecnico'' else ''atendente'' end::public.papel);')
  loop
    v_antes := pg_get_functiondef(('public.' || v.nome)::regproc);
    if array_length(string_to_array(v_antes, v.de), 1) <> 2 then
      raise 'A função % não tem a porta esperada.', v.nome;
    end if;
    execute replace(v_antes, v.de, v.para);
  end loop;
end $$;

-- O técnico não vê dinheiro da loja nem mexe no cadastro.
alter policy "ver o caixa da loja" on public.caixas
  using (loja_id in (select privado.minhas_lojas_desde('atendente')));
alter policy "ver os lançamentos da loja" on public.lancamentos
  using (loja_id in (select privado.minhas_lojas_desde('atendente')));
alter policy "ver as contagens da loja" on public.contagens
  using (loja_id in (select privado.minhas_lojas_desde('atendente')));
alter policy "ver baixas da loja" on public.os_baixas
  using (loja_id in (select privado.minhas_lojas_desde('atendente')));
alter policy "ver notas da loja" on public.os_notas
  using (loja_id in (select privado.minhas_lojas_desde('atendente')));
alter policy "cadastrar cliente na loja" on public.clientes
  with check (loja_id in (select privado.minhas_lojas_desde('atendente')));
alter policy "corrigir cliente da loja" on public.clientes
  using (loja_id in (select privado.minhas_lojas_desde('atendente')))
  with check (loja_id in (select privado.minhas_lojas_desde('atendente')));

-- Do cliente, o técnico vê o nome e o telefone que estão na OS; CPF e e-mail, não.
alter policy "ver clientes da loja" on public.clientes
  using (loja_id in (select privado.minhas_lojas_desde('atendente')));
alter policy "ver correções da loja" on public.os_correcoes
  using (loja_id in (select privado.minhas_lojas()) and (campo in
      ('modelo', 'relato', 'numero_serie', 'acessorios', 'prazo', 'senha', 'cliente_nome', 'cliente_telefone')
    or loja_id in (select privado.minhas_lojas_desde('atendente'))));
-- Ignora as políticas de clientes de propósito: por isso filtra a loja aqui e só tem estas colunas.
create view privado.contatos as
  select id, loja_id, nome, telefone from public.clientes
  where loja_id = any (array(select privado.minhas_lojas()));
grant select on privado.contatos to authenticated;
create or replace view public.os_lista with (security_invoker = true) as
  select o.id, o.loja_id, o.numero, o.situacao, o.motivo_situacao, o.tipo_aparelho, o.modelo,
    o.aberta_em, o.retirado_em, o.garantia_ate,
    ((coalesce(o.retirado_em, now()) at time zone 'America/Recife')::date
      - (o.aberta_em at time zone 'America/Recife')::date) as dias_na_loja,
    c.id as cliente_id, coalesce(o.cliente_nome_na_retirada, c.nome) as cliente_nome, c.telefone as cliente_telefone,
    o.relato,
    o.garantia_ate - (now() at time zone 'America/Recife')::date as garantia_dias_restantes,
    lower(extensions.unaccent(concat_ws(' ', o.numero, coalesce(o.cliente_nome_na_retirada, c.nome),
      c.telefone, o.modelo, o.relato, o.numero_serie))) as busca,
    o.numero_serie, o.acessorios, o.prazo,
    o.prazo - (now() at time zone 'America/Recife')::date as prazo_dias_restantes
  from public.ordens_servico o
  join privado.contatos c on c.loja_id = o.loja_id and c.id = o.cliente_id;

-- A conta do saldo, sem saber quem pergunta: é ela que limita o recebimento e a baixa.
create view privado.saldos with (security_invoker = true) as
  select s.*, s.total_centavos - s.recebido_centavos - s.baixado_centavos as falta_centavos
  from (select o.loja_id, o.id as os_id,
      coalesce((select sum(i.valor_centavos) from public.os_itens i
        where i.loja_id = o.loja_id and i.os_id = o.id and i.removido_em is null), 0)::bigint as total_centavos,
      coalesce((select sum(l.valor_centavos) from public.lancamentos l
        where l.loja_id = o.loja_id and l.os_id = o.id), 0)::bigint as recebido_centavos,
      coalesce((select sum(b.valor_centavos) from public.os_baixas b
        where b.loja_id = o.loja_id and b.os_id = o.id), 0)::bigint as baixado_centavos
    from public.ordens_servico o) s;
grant select on privado.saldos to authenticated;
-- Zero quando não acha: na dúvida, recusa o recebimento.
create or replace function privado.falta_da_os(p_loja_id uuid, p_os_id uuid) returns bigint
language sql stable set search_path = '' as $$
  select coalesce((select falta_centavos from privado.saldos where loja_id = p_loja_id and os_id = p_os_id), 0)
$$;
-- A mesma conta para a tela. Quem não vê os recebimentos veria toda OS como não paga: para ele o
-- saldo não existe, em vez de sair errado. O array faz a pergunta uma vez só, e não uma por OS.
create or replace view public.os_saldos with (security_invoker = true) as
  select * from privado.saldos
  where loja_id = any (array(select privado.minhas_lojas_desde('atendente')));

-- O convite passa a dizer o papel. Dono nunca nasce de convite: um link que vaze não entrega a loja.
alter table privado.links add column papel public.papel;
update privado.links set papel = 'atendente' where finalidade = 'equipe';
alter table privado.links
  add constraint papel_so_no_convite check ((finalidade = 'equipe') = (papel is not null)),
  add constraint dono_nao_nasce_de_convite check (papel <> 'dono');

create or replace function privado.emissor_pode(p_link privado.links) returns boolean
language sql stable set search_path = '' as $$
  select case p_link.finalidade
    when 'loja_nova' then exists (select from privado.administradores where usuario_id = p_link.criado_por)
    when 'equipe' then exists (select from public.membros m
      where m.loja_id = p_link.loja_id and m.usuario_id = p_link.criado_por
        and m.papel <= privado.quem_cuida_de(p_link.papel) and m.removido_em is null)
    -- Trocar a senha é assumir a conta. O dono só troca a de quem não é dono e não tem acesso
    -- a mais nada: nem a outra loja, nem à administração. E que não era dono há pouco: senão
    -- bastaria rebaixar outro dono para entrar no lugar dele. O gerente não troca a de ninguém.
    else not exists (select from privado.administradores where usuario_id = p_link.alvo_id)
      and exists (select from public.membros a where a.loja_id = p_link.loja_id
        and a.usuario_id = p_link.alvo_id and a.removido_em is null
        and (exists (select from privado.administradores where usuario_id = p_link.criado_por)
          or (a.papel <> 'dono'
            and coalesce(a.deixou_de_ser_dono_em < now() - interval '30 days', true)
            and not exists (select from public.membros o where o.usuario_id = a.usuario_id
              and o.loja_id <> a.loja_id and o.removido_em is null)
            and exists (select from public.membros e where e.loja_id = a.loja_id
              and e.usuario_id = p_link.criado_por and e.papel = 'dono' and e.removido_em is null))))
  end
$$;

drop function privado.criar_link(privado.finalidade_do_link, uuid, uuid, interval);
create function privado.criar_link(
  p_finalidade privado.finalidade_do_link, p_loja_id uuid, p_alvo_id uuid, p_validade interval,
  p_papel public.papel default null
) returns text
language plpgsql set search_path = '' as $$
declare
  -- Dois uuid aleatórios: 244 bits.
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into privado.links (finalidade, loja_id, alvo_id, hash, criado_por, expira_em, papel)
    values (p_finalidade, p_loja_id, p_alvo_id, privado.hash_do_token(v_token), auth.uid(), now() + p_validade, p_papel);
  return v_token;
end $$;

drop function public.criar_convite(uuid);
create function public.criar_convite(p_loja_id uuid, p_papel public.papel) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_papel(p_loja_id, privado.quem_cuida_de(p_papel));
  return privado.criar_link('equipe', p_loja_id, null, '7 days', p_papel);
end $$;

create or replace function public.cancelar_link(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links;
begin
  select * into v_link from privado.links where id = p_id for update;
  if v_link.loja_id is null then
    perform privado.exigir_administrador();
  else
    -- Link de senha não tem papel: é do dono.
    perform privado.exigir_papel(v_link.loja_id, privado.quem_cuida_de(v_link.papel));
  end if;
  update privado.links set cancelado_em = now() where id = p_id and usado_em is null and cancelado_em is null;
  if not found then
    raise exception 'link_ja_usado';
  end if;
end $$;

-- Cada um vê os links que pode cancelar; os de senha, usados ou não, só o dono.
drop function public.links_da_equipe(uuid);
create function public.links_da_equipe(p_loja_id uuid)
returns table (id uuid, papel public.papel, para_nome text, por_nome text,
  criado_em timestamptz, expira_em timestamptz, usado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_papel(p_loja_id, 'gerente');
  return query
    select k.id, k.papel, a.nome, coalesce(m.nome, 'Administração'), k.criado_em, k.expira_em, k.usado_em
    from privado.links k
    left join public.membros a on a.loja_id = k.loja_id and a.usuario_id = k.alvo_id
    left join public.membros m on m.loja_id = k.loja_id and m.usuario_id = k.criado_por
    where k.loja_id = p_loja_id and k.finalidade <> 'loja_nova' and k.cancelado_em is null
      and p_loja_id in (select privado.minhas_lojas_desde(privado.quem_cuida_de(k.papel)))
      and ((k.usado_em is null and k.expira_em > now() and privado.emissor_pode(k))
        or (k.finalidade = 'nova_senha' and k.usado_em > now() - interval '30 days'))
    order by k.criado_em desc;
end $$;

create or replace function public.aceitar_convite(p_token text, p_nome text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_link privado.links := privado.ler_link(p_token);
begin
  -- Repetir depois de uma resposta perdida leva à mesma loja.
  if v_link.finalidade <> 'equipe' or v_link.usado_por is distinct from auth.uid() then
    -- Quem está tirando da equipe a pessoa que convidou termina antes de o convite ser conferido.
    perform from public.lojas where id = v_link.loja_id for key share;
    perform privado.exigir_link_valido(v_link, 'equipe');
    if v_link.loja_id in (select privado.minhas_lojas()) then
      raise exception 'ja_participa';
    end if;
    insert into public.membros (loja_id, usuario_id, nome, papel)
      values (v_link.loja_id, auth.uid(), btrim(p_nome), v_link.papel)
      -- Quem volta mantém o nome: ele assina o que a pessoa já fez.
      on conflict (loja_id, usuario_id) do update
        set papel = excluded.papel, removido_em = null;
    update privado.links set usado_por = auth.uid(), usado_em = now() where id = v_link.id;
  end if;
  perform privado.exigir_loja(v_link.loja_id);
  return v_link.loja_id;
end $$;

create or replace function public.remover_membro(p_loja_id uuid, p_usuario_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_papel public.papel;
begin
  perform privado.exigir_papel(p_loja_id, 'gerente');
  -- A trava põe em fila quem muda a equipe. Só depois dela os dois papéis são lidos: qualquer
  -- um pode ter mudado enquanto este pedido esperava.
  perform from public.lojas where id = p_loja_id for update;
  perform privado.exigir_papel(p_loja_id, 'gerente');
  select papel into v_papel from public.membros
    where loja_id = p_loja_id and usuario_id = p_usuario_id and removido_em is null;
  if not found then
    raise exception 'membro_nao_encontrado';
  end if;
  perform privado.exigir_papel(p_loja_id, privado.quem_cuida_de(v_papel));
  update public.membros set removido_em = now(),
      deixou_de_ser_dono_em = case when papel = 'dono' then now() else deixou_de_ser_dono_em end
    where loja_id = p_loja_id and usuario_id = p_usuario_id;
  perform privado.exigir_que_sobre_dono(p_loja_id);
end $$;

grant execute on function public.criar_convite, public.links_da_equipe to authenticated;
