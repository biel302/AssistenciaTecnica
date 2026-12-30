-- O cadastro do cliente se corrige por um lugar só, que deixa rastro. Antes, e-mail e documento mudavam direto na tabela, sem rastro.
revoke update (email, cpf_cnpj) on public.clientes from authenticated;
alter table public.clientes
  add constraint email_valido check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(email) <= 200);

alter table public.os_correcoes drop constraint os_correcoes_campo_check;
alter table public.os_correcoes add constraint os_correcoes_campo_check check (campo in
  ('modelo', 'relato', 'cliente_nome', 'cliente_telefone', 'cliente_email', 'cliente_cpf_cnpj',
   'numero_serie', 'acessorios', 'prazo', 'senha'));

-- Nulo mantém o que está gravado; texto vazio apaga (menos o nome, que é obrigatório).
create function privado.corrigir_cadastro(
  p_loja_id uuid, p_cliente_id uuid, p_nome text, p_telefone text, p_email text, p_cpf_cnpj text
) returns void
language plpgsql set search_path = '' as $$
declare
  v_antes public.clientes;
begin
  select * into v_antes from public.clientes
    where id = p_cliente_id and loja_id = p_loja_id for update;
  if not found then
    raise exception 'cliente_nao_encontrado';
  end if;
  -- O rastro fica em cada OS que está na loja; se não houver nenhuma, na última que o cliente teve.
  insert into public.os_correcoes (loja_id, os_id, campo, antes, depois)
    select p_loja_id, o.id, campo, antes, nullif(btrim(depois), '') from (values
      ('cliente_nome', v_antes.nome, p_nome), ('cliente_telefone', v_antes.telefone, p_telefone),
      ('cliente_email', v_antes.email, p_email), ('cliente_cpf_cnpj', v_antes.cpf_cnpj, p_cpf_cnpj)
    ) as mudanca (campo, antes, depois)
    cross join (select id, retirado_em, not bool_or(retirado_em is null) over () and numero = max(numero) over () as ultima
      from public.ordens_servico where loja_id = p_loja_id and cliente_id = p_cliente_id) o
    where (o.retirado_em is null or o.ultima)
      and depois is not null and nullif(btrim(depois), '') is distinct from antes;
  update public.clientes set
      nome = coalesce(btrim(p_nome), nome),
      telefone = case when p_telefone is null then telefone else nullif(btrim(p_telefone), '') end,
      email = case when p_email is null then email else nullif(btrim(p_email), '') end,
      cpf_cnpj = case when p_cpf_cnpj is null then cpf_cnpj else nullif(btrim(p_cpf_cnpj), '') end
    where id = p_cliente_id and loja_id = p_loja_id;
exception when unique_violation then
  raise exception 'documento_de_outro_cliente';
end $$;

create function public.corrigir_cliente(
  p_loja_id uuid, p_cliente_id uuid, p_nome text default null, p_telefone text default null,
  p_email text default null, p_cpf_cnpj text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_loja(p_loja_id);
  perform privado.corrigir_cadastro(p_loja_id, p_cliente_id, p_nome, p_telefone, p_email, p_cpf_cnpj);
end $$;

create or replace function public.corrigir_os(
  p_loja_id uuid, p_os_id uuid, p_modelo text default null, p_relato text default null,
  p_cliente_nome text default null, p_cliente_telefone text default null,
  p_numero_serie text default null, p_acessorios text default null, p_prazo text default null,
  p_senha text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_os public.ordens_servico;
  v_senha text;
begin
  perform privado.exigir_loja(p_loja_id);
  -- Cliente antes da OS: corrigir duas OS do mesmo cliente ao mesmo tempo não vira impasse.
  perform from public.clientes c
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
  insert into public.os_correcoes (loja_id, os_id, campo, antes, depois)
    select p_loja_id, p_os_id, campo, antes, nullif(btrim(depois), '') from (values
      ('modelo', v_os.modelo, p_modelo), ('relato', v_os.relato, p_relato),
      ('numero_serie', v_os.numero_serie, case when p_numero_serie is not null
        then coalesce(privado.limpar_serie(p_numero_serie), '') end),
      ('acessorios', v_os.acessorios, p_acessorios),
      ('prazo', v_os.prazo::text, p_prazo)
    ) as mudanca (campo, antes, depois)
    where depois is not null and nullif(btrim(depois), '') is distinct from antes;
  update public.ordens_servico
    set modelo = coalesce(btrim(p_modelo), modelo), relato = coalesce(btrim(p_relato), relato),
      numero_serie = case when p_numero_serie is null then numero_serie else privado.limpar_serie(p_numero_serie) end,
      acessorios = case when p_acessorios is null then acessorios else nullif(btrim(p_acessorios), '') end,
      prazo = case when p_prazo is null then prazo else nullif(p_prazo, '')::date end
    where id = p_os_id and loja_id = p_loja_id;
  -- O cadastro vale para todas as OS do cliente na loja: o rastro fica em cada uma.
  perform privado.corrigir_cadastro(p_loja_id, v_os.cliente_id, p_cliente_nome, p_cliente_telefone, null, null);
  select senha into v_senha from public.os_senhas where loja_id = p_loja_id and os_id = p_os_id;
  if p_senha is not null and nullif(btrim(p_senha), '') is distinct from v_senha then
    delete from public.os_senhas where loja_id = p_loja_id and os_id = p_os_id;
    if btrim(p_senha) <> '' then
      insert into public.os_senhas (loja_id, os_id, senha) values (p_loja_id, p_os_id, btrim(p_senha));
    end if;
    insert into public.os_correcoes (loja_id, os_id, campo) values (p_loja_id, p_os_id, 'senha');
  end if;
end $$;

-- A nota emitida fora do sistema (portal da prefeitura, contador): número e link para achar depois.
create type public.tipo_nota as enum ('servico', 'produto');
create table public.os_notas (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  os_id uuid not null,
  tipo public.tipo_nota not null,
  numero text not null check (btrim(numero) <> '' and length(numero) <= 60),
  -- Só https: o link é aberto por outra pessoa da loja.
  link text check (link ~ '^https://[^\s]+$' and length(link) <= 500),
  registrada_por uuid not null default auth.uid() references auth.users (id),
  registrada_em timestamptz not null default now(),
  removida_por uuid references auth.users (id),
  removida_em timestamptz,
  foreign key (loja_id, os_id) references public.ordens_servico (loja_id, id),
  check ((removida_em is null) = (removida_por is null))
);
create index on public.os_notas (loja_id, os_id);
create unique index nota_uma_vez_por_os on public.os_notas (loja_id, os_id, tipo, numero) where removida_em is null;
create trigger nunca_apagar before delete or truncate on public.os_notas
  for each statement execute function privado.proibir_alteracao();

create function public.registrar_nota_os(
  p_loja_id uuid, p_os_id uuid, p_tipo public.tipo_nota, p_numero text, p_link text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.exigir_loja(p_loja_id);
  insert into public.os_notas (loja_id, os_id, tipo, numero, link)
    values (p_loja_id, p_os_id, p_tipo, btrim(p_numero), nullif(btrim(p_link), '')) returning id into v_id;
  return v_id;
exception
  when unique_violation then raise exception 'nota_ja_registrada';
  when foreign_key_violation then raise exception 'os_nao_encontrada';
end $$;

create function public.remover_nota_os(p_loja_id uuid, p_nota_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_loja(p_loja_id);
  update public.os_notas set removida_em = now(), removida_por = auth.uid()
    where id = p_nota_id and loja_id = p_loja_id and removida_em is null;
  if not found then
    raise exception 'nota_nao_encontrada';
  end if;
end $$;

alter table public.os_notas enable row level security;
create policy "ver notas da loja" on public.os_notas for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
grant select on public.os_notas to authenticated;
grant execute on function public.corrigir_cliente, public.registrar_nota_os, public.remover_nota_os to authenticated;

-- O dono desiste de cobrar: os itens não mudam depois da retirada, então sem isto um desconto
-- ou um calote ficaria em "a receber" para sempre. Não é dinheiro: não passa pelo caixa.
create table public.os_baixas (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  os_id uuid not null,
  valor_centavos bigint not null check (valor_centavos > 0),
  motivo text not null check (btrim(motivo) <> '' and length(motivo) <= 200),
  por uuid not null default auth.uid() references auth.users (id),
  em timestamptz not null default now(),
  foreign key (loja_id, os_id) references public.ordens_servico (loja_id, id)
);
create index on public.os_baixas (loja_id, os_id);
create trigger imutavel before update or delete or truncate on public.os_baixas
  for each statement execute function privado.proibir_alteracao();
alter table public.os_baixas enable row level security;
create policy "ver baixas da loja" on public.os_baixas for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));

-- O único lugar que diz quanto falta de uma OS. Aqui e em os_a_receber, subconsultas por OS em
-- vez de junções: com a estatística atrasada (loja nova), a junção relia a loja inteira por OS.
create view public.os_saldos with (security_invoker = true) as
  select s.*, s.total_centavos - s.recebido_centavos - s.baixado_centavos as falta_centavos
  from (select o.loja_id, o.id as os_id,
      coalesce((select sum(i.valor_centavos) from public.os_itens i
        where i.loja_id = o.loja_id and i.os_id = o.id and i.removido_em is null), 0)::bigint as total_centavos,
      coalesce((select sum(l.valor_centavos) from public.lancamentos l
        where l.loja_id = o.loja_id and l.os_id = o.id), 0)::bigint as recebido_centavos,
      coalesce((select sum(b.valor_centavos) from public.os_baixas b
        where b.loja_id = o.loja_id and b.os_id = o.id), 0)::bigint as baixado_centavos
    from public.ordens_servico o) s;

create function privado.falta_da_os(p_loja_id uuid, p_os_id uuid) returns bigint
language sql stable set search_path = '' as $$
  select falta_centavos from public.os_saldos where loja_id = p_loja_id and os_id = p_os_id
$$;

create function public.baixar_saldo_os(p_loja_id uuid, p_os_id uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_falta bigint;
begin
  perform privado.exigir_dono(p_loja_id);
  -- A mesma trava de receber_os: não se baixa o que está sendo pago agora.
  perform from public.ordens_servico
    where id = p_os_id and loja_id = p_loja_id and situacao = 'entregue' for update;
  if not found then
    raise exception 'baixa_antes_da_entrega';
  end if;
  v_falta := privado.falta_da_os(p_loja_id, p_os_id);
  if v_falta <= 0 then
    raise exception 'nada_a_receber';
  end if;
  insert into public.os_baixas (loja_id, os_id, valor_centavos, motivo)
    values (p_loja_id, p_os_id, v_falta, btrim(p_motivo));
end $$;

create or replace function public.receber_os(
  p_loja_id uuid, p_os_id uuid, p_forma public.forma_pagamento, p_valor_centavos bigint,
  p_id uuid default gen_random_uuid()
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_novo public.lancamentos;
  v_numero integer;
begin
  perform privado.exigir_loja(p_loja_id);
  -- A trava na OS impede que duas pessoas recebam a mesma dívida ao mesmo tempo.
  select numero into v_numero from public.ordens_servico
    where id = p_os_id and loja_id = p_loja_id for update;
  if not found then
    raise exception 'os_nao_encontrada';
  end if;
  if p_valor_centavos is null or p_valor_centavos <= 0 then
    raise exception 'valor_invalido';
  end if;
  v_novo.id := p_id;
  v_novo.loja_id := p_loja_id;
  v_novo.tipo := 'entrada';
  v_novo.forma := p_forma;
  v_novo.valor_centavos := p_valor_centavos;
  v_novo.motivo := 'Recebimento da OS ' || v_numero;
  v_novo.os_id := p_os_id;
  if privado.lancamento_repetido(v_novo) then
    return p_id;
  end if;
  if p_valor_centavos > privado.falta_da_os(p_loja_id, p_os_id) then
    raise exception 'recebimento_maior_que_a_divida';
  end if;
  insert into public.lancamentos (id, loja_id, caixa_id, tipo, forma, valor_centavos, motivo, os_id)
    values (p_id, p_loja_id, privado.caixa_aberto(p_loja_id), v_novo.tipo, v_novo.forma,
      v_novo.valor_centavos, v_novo.motivo, p_os_id);
  return p_id;
end $$;

-- Só as entregues: o orçamento de uma OS cancelada ou não aprovada não é dívida.
create view public.os_a_receber with (security_invoker = true) as
  select * from (select l.*, (select s.falta_centavos from public.os_saldos s
      where s.loja_id = l.loja_id and s.os_id = l.id) as falta_centavos
    from public.os_lista l where l.situacao = 'entregue') entregues
  where falta_centavos > 0;

create view public.os_a_receber_total with (security_invoker = true) as
  select loja_id, count(*) as quantas, sum(falta_centavos)::bigint as falta_centavos
  from public.os_a_receber group by 1;

create view public.os_baixas_lista with (security_invoker = true) as
  select b.id, b.loja_id, b.os_id, b.valor_centavos, b.motivo, b.em, m.nome as por_nome
  from public.os_baixas b
  left join public.membros m on m.loja_id = b.loja_id and m.usuario_id = b.por;

create view public.clientes_lista with (security_invoker = true) as
  select c.id, c.loja_id, c.nome, c.telefone, c.email, c.cpf_cnpj,
    lower(extensions.unaccent(concat_ws(' ', c.nome, c.telefone, c.cpf_cnpj, c.email))) as busca,
    lower(extensions.unaccent(c.nome)) as ordem,
    (select count(*) from public.ordens_servico o
      where o.loja_id = c.loja_id and o.cliente_id = c.id) as total_os,
    (select count(*) from public.ordens_servico o
      where o.loja_id = c.loja_id and o.cliente_id = c.id and o.retirado_em is null) as na_loja,
    (select max(o.aberta_em) from public.ordens_servico o
      where o.loja_id = c.loja_id and o.cliente_id = c.id) as ultima_os_em
  from public.clientes c;
-- A lista responde às mesmas buscas e a mais documento e e-mail.
drop view public.clientes_busca;
grant select on public.os_saldos, public.os_baixas, public.os_baixas_lista, public.os_a_receber, public.os_a_receber_total, public.clientes_lista to authenticated;
grant execute on function public.baixar_saldo_os to authenticated;
