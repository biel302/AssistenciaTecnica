-- O que mais se anota quando o aparelho chega: identificação, acessórios, prazo e senha.
alter table public.ordens_servico
  add column numero_serie text check (numero_serie <> '' and length(numero_serie) <= 40),
  add column acessorios text check (btrim(acessorios) <> '' and length(acessorios) <= 500),
  -- Dia prometido ao cliente. Não é a garantia, que só começa na entrega.
  add column prazo date;

create function privado.validar_prazo() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_abertura date := (new.aberta_em at time zone 'America/Recife')::date;
begin
  if new.prazo not between v_abertura and v_abertura + 365 then
    raise exception 'prazo_invalido';
  end if;
  return new;
end $$;
create trigger validar_prazo before insert or update of prazo on public.ordens_servico
  for each row execute function privado.validar_prazo();

-- A senha do aparelho fica fora da OS para poder sumir: a OS nunca é apagada, e a senha
-- só serve enquanto o aparelho está na loja.
create table public.os_senhas (
  loja_id uuid not null,
  os_id uuid not null,
  senha text not null check (btrim(senha) <> '' and length(senha) <= 100),
  primary key (loja_id, os_id),
  foreign key (loja_id, os_id) references public.ordens_servico (loja_id, id)
);
alter table public.os_senhas enable row level security;
create policy "ver senhas da loja" on public.os_senhas for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
grant select on public.os_senhas to authenticated;

create function privado.apagar_senha() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.os_senhas where loja_id = new.loja_id and os_id = new.id;
  return null;
end $$;
create trigger apagar_senha after update on public.ordens_servico for each row
  when (old.retirado_em is null and new.retirado_em is not null)
  execute function privado.apagar_senha();

-- A troca da senha deixa rastro de quem e quando; a senha em si, nunca.
alter table public.os_correcoes drop constraint os_correcoes_campo_check;
alter table public.os_correcoes add constraint os_correcoes_campo_check check (campo in
  ('modelo', 'relato', 'cliente_nome', 'cliente_telefone', 'numero_serie', 'acessorios', 'prazo', 'senha'));
alter table public.os_correcoes add constraint senha_fora_do_rastro
  check (campo <> 'senha' or (antes is null and depois is null));

-- Sem espaços e em maiúsculas: o mesmo IMEI digitado de dois jeitos é o mesmo.
create function privado.limpar_serie(p_texto text) returns text
language sql immutable set search_path = '' as $$
  select nullif(upper(regexp_replace(p_texto, '\s', '', 'g')), '')
$$;

drop function public.abrir_os(uuid, public.tipo_aparelho, text, text, jsonb, uuid, text, text, uuid);
create function public.abrir_os(
  p_loja_id uuid, p_tipo_aparelho public.tipo_aparelho, p_modelo text, p_relato text,
  p_testes jsonb default '{}', p_cliente_id uuid default null,
  p_cliente_nome text default null, p_cliente_telefone text default null,
  p_id uuid default gen_random_uuid(),
  p_numero_serie text default '', p_acessorios text default '', p_prazo text default '', p_senha text default ''
) returns table (id uuid, numero integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_cliente uuid := p_cliente_id;
  v_numero integer;
  v_serie text := privado.limpar_serie(p_numero_serie);
  v_acessorios text := nullif(btrim(p_acessorios), '');
  v_prazo date := nullif(p_prazo, '')::date;
  v_senha text := nullif(btrim(p_senha), '');
begin
  perform privado.exigir_loja(p_loja_id);
  perform from public.lojas where lojas.id = p_loja_id for update;
  select o.numero into v_numero from public.ordens_servico o
    where o.id = p_id and o.loja_id = p_loja_id;
  if found then
    -- Só é repetição se tudo for igual: outro cliente sobre o mesmo id é outra OS.
    if not exists (
      select from public.ordens_servico o
      join public.clientes c on c.id = o.cliente_id and c.loja_id = o.loja_id
      left join public.os_senhas s on s.loja_id = o.loja_id and s.os_id = o.id
      where o.id = p_id and o.tipo_aparelho = p_tipo_aparelho
        and o.modelo = btrim(p_modelo) and o.relato = btrim(p_relato)
        and (o.numero_serie, o.acessorios, o.prazo, s.senha)
          is not distinct from (v_serie, v_acessorios, v_prazo, v_senha)
        and (c.id = p_cliente_id or (p_cliente_id is null and c.nome = btrim(p_cliente_nome)
          and c.telefone is not distinct from nullif(p_cliente_telefone, '')))
        and not exists (
          select from public.os_checklist k
          where k.loja_id = o.loja_id and k.os_id = o.id and k.momento = 'entrada'
            and k.resultado::text <> coalesce(p_testes ->> k.item, 'nao_testado'))
    ) then
      raise exception 'os_ja_aberta';
    end if;
    return query select p_id, v_numero;
    return;
  end if;
  if v_cliente is null then
    insert into public.clientes (loja_id, nome, telefone)
      values (p_loja_id, btrim(p_cliente_nome), nullif(p_cliente_telefone, ''))
      returning clientes.id into v_cliente;
  end if;
  update public.lojas set ultimo_numero_os = ultimo_numero_os + 1
    where lojas.id = p_loja_id returning ultimo_numero_os into v_numero;
  insert into public.ordens_servico
      (id, loja_id, numero, cliente_id, tipo_aparelho, modelo, relato, numero_serie, acessorios, prazo)
    values (p_id, p_loja_id, v_numero, v_cliente, p_tipo_aparelho, btrim(p_modelo), btrim(p_relato),
      v_serie, v_acessorios, v_prazo);
  if v_senha is not null then
    insert into public.os_senhas (loja_id, os_id, senha) values (p_loja_id, p_id, v_senha);
  end if;
  if exists (
    select from jsonb_object_keys(p_testes) as k
    where k not in (select item from public.checklist_itens where tipo_aparelho = p_tipo_aparelho)
  ) then
    raise exception 'item_fora_do_checklist';
  end if;
  update public.os_checklist c set resultado = t.valor::public.resultado_teste
    from jsonb_each_text(p_testes) as t (item, valor)
    where c.loja_id = p_loja_id and c.os_id = p_id and c.momento = 'entrada' and c.item = t.item;
  return query select p_id, v_numero;
end $$;

-- Nulo mantém o que está gravado; texto vazio apaga (só os campos que podem ficar vazios).
drop function public.corrigir_os(uuid, uuid, text, text, text, text);
create function public.corrigir_os(
  p_loja_id uuid, p_os_id uuid, p_modelo text default null, p_relato text default null,
  p_cliente_nome text default null, p_cliente_telefone text default null,
  p_numero_serie text default null, p_acessorios text default null, p_prazo text default null,
  p_senha text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_os public.ordens_servico;
  v_cliente public.clientes;
  v_senha text;
begin
  perform privado.exigir_loja(p_loja_id);
  -- Cliente antes da OS: corrigir duas OS do mesmo cliente ao mesmo tempo não vira impasse.
  select c.* into v_cliente from public.clientes c
    join public.ordens_servico o on o.cliente_id = c.id and o.loja_id = c.loja_id
    where o.id = p_os_id and o.loja_id = p_loja_id for update of c;
  select * into v_os from public.ordens_servico
    where id = p_os_id and loja_id = p_loja_id for update;
  if not found then
    raise exception 'os_nao_encontrada';
  end if;
  if v_os.retirado_em is not null then
    raise exception 'aparelho_ja_retirado';
  end if;
  -- O cadastro vale para todas as OS do cliente na loja: o rastro fica em cada uma.
  insert into public.os_correcoes (loja_id, os_id, campo, antes, depois)
    select p_loja_id, o.id, campo, antes, nullif(btrim(depois), '') from (values
      ('modelo', v_os.modelo, p_modelo, false), ('relato', v_os.relato, p_relato, false),
      ('numero_serie', v_os.numero_serie, case when p_numero_serie is not null
        then coalesce(privado.limpar_serie(p_numero_serie), '') end, false),
      ('acessorios', v_os.acessorios, p_acessorios, false),
      ('prazo', v_os.prazo::text, p_prazo, false),
      ('cliente_nome', v_cliente.nome, p_cliente_nome, true),
      ('cliente_telefone', v_cliente.telefone, p_cliente_telefone, true)
    ) as mudanca (campo, antes, depois, do_cadastro)
    join public.ordens_servico o on o.loja_id = p_loja_id and o.cliente_id = v_os.cliente_id
      and (o.id = p_os_id or (do_cadastro and o.retirado_em is null))
    where depois is not null and nullif(btrim(depois), '') is distinct from antes;
  update public.ordens_servico
    set modelo = coalesce(btrim(p_modelo), modelo), relato = coalesce(btrim(p_relato), relato),
      numero_serie = case when p_numero_serie is null then numero_serie else privado.limpar_serie(p_numero_serie) end,
      acessorios = case when p_acessorios is null then acessorios else nullif(btrim(p_acessorios), '') end,
      prazo = case when p_prazo is null then prazo else nullif(p_prazo, '')::date end
    where id = p_os_id and loja_id = p_loja_id;
  update public.clientes set nome = coalesce(btrim(p_cliente_nome), nome),
      telefone = case when p_cliente_telefone is null then telefone else nullif(btrim(p_cliente_telefone), '') end
    where id = v_os.cliente_id and loja_id = p_loja_id;
  select senha into v_senha from public.os_senhas where loja_id = p_loja_id and os_id = p_os_id;
  if p_senha is not null and nullif(btrim(p_senha), '') is distinct from v_senha then
    delete from public.os_senhas where loja_id = p_loja_id and os_id = p_os_id;
    if btrim(p_senha) <> '' then
      insert into public.os_senhas (loja_id, os_id, senha) values (p_loja_id, p_os_id, btrim(p_senha));
    end if;
    insert into public.os_correcoes (loja_id, os_id, campo) values (p_loja_id, p_os_id, 'senha');
  end if;
end $$;
grant execute on function public.abrir_os, public.corrigir_os to authenticated;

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
  join public.clientes c on c.loja_id = o.loja_id and c.id = o.cliente_id;
