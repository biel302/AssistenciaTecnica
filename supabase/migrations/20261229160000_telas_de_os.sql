create schema if not exists extensions;
grant usage on schema extensions to authenticated;
create extension if not exists unaccent with schema extensions;
grant execute on function extensions.unaccent(text) to authenticated;

alter table public.membros add column nome text not null check (btrim(nome) <> '');
-- DDD e número, só dígitos: a mesma pessoa não vira duas por causa do traço ou do 55.
alter table public.clientes add constraint telefone_so_digitos check (telefone ~ '^\d{10,11}$');
-- Nome e telefone só mudam por corrigir_os, que guarda o valor anterior.
revoke update (nome, telefone) on public.clientes from authenticated;

-- Correção de dado digitado errado: a OS serve de prova, então nada some sem rastro.
create table public.os_correcoes (
  id bigint generated always as identity primary key,
  loja_id uuid not null,
  os_id uuid not null,
  campo text not null check (campo in ('modelo', 'relato', 'cliente_nome', 'cliente_telefone')),
  antes text,
  depois text,
  por uuid not null default auth.uid() references auth.users (id),
  em timestamptz not null default now(),
  foreign key (loja_id, os_id) references public.ordens_servico (loja_id, id)
);
create index on public.os_correcoes (loja_id, os_id, id);
create trigger imutavel before update or delete or truncate on public.os_correcoes
  for each statement execute function privado.proibir_alteracao();

-- A retirada sem conserto não muda a situação, mas também precisa de autor e hora.
alter table public.os_historico add column retirada boolean not null default false;
create function privado.registrar_retirada_no_historico() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.os_historico (loja_id, os_id, situacao, por, retirada)
    values (new.loja_id, new.id, new.situacao, auth.uid(), true);
  return null;
end $$;
create trigger retirada_no_historico after update on public.ordens_servico for each row
  when (old.retirado_em is null and new.retirado_em is not null and old.situacao = new.situacao)
  execute function privado.registrar_retirada_no_historico();

-- Corrigir o cadastro depois não reescreve de quem era a OS já encerrada.
alter table public.ordens_servico add column cliente_nome_na_retirada text;
create function privado.congelar_cliente() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select nome into new.cliente_nome_na_retirada from public.clientes
    where id = new.cliente_id and loja_id = new.loja_id;
  return new;
end $$;
create trigger congelar_cliente before update on public.ordens_servico for each row
  when (old.retirado_em is null and new.retirado_em is not null)
  execute function privado.congelar_cliente();

create type public.tipo_item as enum ('peca', 'servico');
create table public.os_itens (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  os_id uuid not null,
  tipo public.tipo_item not null,
  descricao text not null check (btrim(descricao) <> ''),
  valor_centavos bigint not null check (valor_centavos between 0 and 100000000),
  criado_por uuid not null default auth.uid() references auth.users (id),
  criado_em timestamptz not null default now(),
  removido_por uuid references auth.users (id),
  removido_em timestamptz,
  foreign key (loja_id, os_id) references public.ordens_servico (loja_id, id),
  check ((removido_em is null) = (removido_por is null))
);
create index on public.os_itens (loja_id, os_id, criado_em);

create trigger nunca_apagar before delete or truncate on public.os_itens
  for each statement execute function privado.proibir_alteracao();

create function privado.validar_item_os() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform from public.ordens_servico
    where id = new.os_id and loja_id = new.loja_id and retirado_em is null for share;
  if not found then
    raise exception 'aparelho_ja_retirado';
  end if;
  if tg_op = 'UPDATE' and (old.removido_em is not null or
    (new.loja_id, new.os_id, new.tipo, new.descricao, new.valor_centavos)
      is distinct from (old.loja_id, old.os_id, old.tipo, old.descricao, old.valor_centavos)) then
    raise exception 'registro_imutavel: item só pode ser removido';
  end if;
  return new;
end $$;
create trigger validar before insert or update on public.os_itens
  for each row execute function privado.validar_item_os();

create function public.adicionar_item_os(
  p_loja_id uuid, p_os_id uuid, p_tipo public.tipo_item, p_descricao text, p_valor_centavos bigint
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.exigir_loja(p_loja_id);
  -- Até R$ 1 milhão: acima disso é erro de digitação.
  if p_valor_centavos is null or p_valor_centavos not between 0 and 100000000 then
    raise exception 'valor_invalido';
  end if;
  insert into public.os_itens (loja_id, os_id, tipo, descricao, valor_centavos)
    values (p_loja_id, p_os_id, p_tipo, btrim(p_descricao), p_valor_centavos) returning id into v_id;
  return v_id;
end $$;

create function public.remover_item_os(p_loja_id uuid, p_item_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_loja(p_loja_id);
  update public.os_itens set removido_em = now(), removido_por = auth.uid()
    where id = p_item_id and loja_id = p_loja_id and removido_em is null;
  if not found then
    raise exception 'item_nao_encontrado';
  end if;
end $$;

-- Abre a OS inteira de uma vez: cliente (existente ou novo), número e checklist.
-- Se algo falhar, nada fica gravado pela metade. O id vem da tela: repetir o pedido
-- depois de uma resposta perdida devolve a mesma OS em vez de abrir outra.
drop function public.abrir_os(uuid, uuid, public.tipo_aparelho, text, text);
create function public.abrir_os(
  p_loja_id uuid, p_tipo_aparelho public.tipo_aparelho, p_modelo text, p_relato text,
  p_testes jsonb default '{}', p_cliente_id uuid default null,
  p_cliente_nome text default null, p_cliente_telefone text default null,
  p_id uuid default gen_random_uuid()
) returns table (id uuid, numero integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_cliente uuid := p_cliente_id;
  v_numero integer;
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
      where o.id = p_id and o.tipo_aparelho = p_tipo_aparelho
        and o.modelo = btrim(p_modelo) and o.relato = btrim(p_relato)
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
  insert into public.ordens_servico (id, loja_id, numero, cliente_id, tipo_aparelho, modelo, relato)
    values (p_id, p_loja_id, v_numero, v_cliente, p_tipo_aparelho, btrim(p_modelo), btrim(p_relato));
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

-- shortcut: a busca varre as OS da loja; acima de umas 50 mil por loja, criar índice trigram.
create or replace view public.os_lista with (security_invoker = true) as
  select o.id, o.loja_id, o.numero, o.situacao, o.motivo_situacao, o.tipo_aparelho, o.modelo,
    o.aberta_em, o.retirado_em, o.garantia_ate,
    ((coalesce(o.retirado_em, now()) at time zone 'America/Recife')::date
      - (o.aberta_em at time zone 'America/Recife')::date) as dias_na_loja,
    c.id as cliente_id, coalesce(o.cliente_nome_na_retirada, c.nome) as cliente_nome, c.telefone as cliente_telefone,
    o.relato,
    o.garantia_ate - (now() at time zone 'America/Recife')::date as garantia_dias_restantes,
    lower(extensions.unaccent(
      concat_ws(' ', o.numero, coalesce(o.cliente_nome_na_retirada, c.nome), c.telefone, o.modelo, o.relato))) as busca
  from public.ordens_servico o
  join public.clientes c on c.loja_id = o.loja_id and c.id = o.cliente_id;

create view public.os_contagem with (security_invoker = true) as
  select loja_id, situacao, retirado_em is null as na_loja, count(*) as total
  from public.ordens_servico group by 1, 2, 3;

create view public.os_historico_lista with (security_invoker = true) as
  select e.*, m.nome as por_nome from (
    select 'h' || id as chave, loja_id, os_id, em, por, situacao, retirada, motivo,
      null::text as campo, null::text as antes, null::text as depois from public.os_historico
    union all
    select 'c' || id, loja_id, os_id, em, por, null, false, null, campo, antes, depois
      from public.os_correcoes
  ) e
  left join public.membros m on m.loja_id = e.loja_id and m.usuario_id = e.por;

create view public.clientes_busca with (security_invoker = true) as
  select id, loja_id, nome, telefone,
    lower(extensions.unaccent(concat_ws(' ', nome, telefone))) as busca
  from public.clientes;

alter table public.os_correcoes enable row level security;
create policy "ver correções da loja" on public.os_correcoes for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
alter table public.os_itens enable row level security;
create policy "ver itens da loja" on public.os_itens for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));

grant select on public.os_correcoes, public.os_itens, public.os_contagem, public.os_historico_lista, public.clientes_busca
  to authenticated;
grant execute on function public.adicionar_item_os, public.remover_item_os, public.abrir_os
  to authenticated;

-- Fotos: loja/os/arquivo. A consulta à OS passa pelo RLS, então só vale para a própria loja.
-- Sem política de alterar ou apagar: a foto é prova do estado do aparelho.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('fotos-os', 'fotos-os', false, 5242880, array['image/jpeg']);
create policy "ver fotos da loja" on storage.objects for select to authenticated
  using (bucket_id = 'fotos-os' and cardinality(storage.foldername(name)) = 2 and exists (
    select from public.ordens_servico o
    where o.loja_id::text = (storage.foldername(objects.name))[1]
      and o.id::text = (storage.foldername(objects.name))[2]));
create policy "enviar fotos da loja" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-os' and cardinality(storage.foldername(name)) = 2 and exists (
    select from public.ordens_servico o
    where o.loja_id::text = (storage.foldername(objects.name))[1]
      and o.id::text = (storage.foldername(objects.name))[2]
      and o.retirado_em is null));

-- Corrige o que foi digitado errado na abertura, guardando o valor anterior. Só mexe nos
-- campos informados, para duas pessoas corrigindo campos diferentes não se desfazerem.
create function public.corrigir_os(
  p_loja_id uuid, p_os_id uuid, p_modelo text default null, p_relato text default null,
  p_cliente_nome text default null, p_cliente_telefone text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_os public.ordens_servico;
  v_cliente public.clientes;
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
      ('cliente_nome', v_cliente.nome, p_cliente_nome, true),
      ('cliente_telefone', v_cliente.telefone, p_cliente_telefone, true)
    ) as mudanca (campo, antes, depois, do_cadastro)
    join public.ordens_servico o on o.loja_id = p_loja_id and o.cliente_id = v_os.cliente_id
      and (o.id = p_os_id or (do_cadastro and o.retirado_em is null))
    where depois is not null and nullif(btrim(depois), '') is distinct from antes;
  update public.ordens_servico
    set modelo = coalesce(btrim(p_modelo), modelo), relato = coalesce(btrim(p_relato), relato)
    where id = p_os_id and loja_id = p_loja_id;
  update public.clientes set nome = coalesce(btrim(p_cliente_nome), nome),
      telefone = case when p_cliente_telefone is null then telefone else nullif(btrim(p_cliente_telefone), '') end
    where id = v_os.cliente_id and loja_id = p_loja_id;
end $$;

-- Primeiro acesso: quem cria a loja vira membro dela.
create function public.criar_loja(p_nome text, p_seu_nome text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  -- Dois cliques ao mesmo tempo não criam duas lojas.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if exists (select from privado.minhas_lojas()) then
    raise exception 'ja_tem_loja';
  end if;
  insert into public.lojas (nome) values (btrim(p_nome)) returning id into v_id;
  insert into public.membros (loja_id, usuario_id, nome) values (v_id, auth.uid(), btrim(p_seu_nome));
  -- Só aqui a loja existe para ser conferida; se não for do usuário, tudo se desfaz.
  perform privado.exigir_loja(v_id);
  return v_id;
end $$;
grant execute on function public.corrigir_os, public.criar_loja to authenticated;
