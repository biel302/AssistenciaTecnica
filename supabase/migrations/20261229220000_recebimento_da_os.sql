-- O que o cliente paga entra no caixa ligado à OS. Recebido = soma dos lançamentos da OS.
alter table public.lancamentos
  add column os_id uuid,
  add foreign key (loja_id, os_id) references public.ordens_servico (loja_id, id),
  add constraint os_so_em_recebimento check (os_id is null or tipo in ('entrada', 'estorno')),
  add constraint motivo_curto check (length(motivo) <= 200);
create index on public.lancamentos (loja_id, os_id) where os_id is not null;

create or replace function privado.validar_lancamento() returns trigger
language plpgsql set search_path = '' as $$
declare
  original public.lancamentos;
begin
  -- for share: o caixa não fecha enquanto este lançamento não terminar.
  perform from public.caixas
    where id = new.caixa_id and loja_id = new.loja_id and fechado_em is null for share;
  if not found then
    raise exception 'caixa_fechado';
  end if;
  if new.tipo = 'estorno' then
    select * into original from public.lancamentos
      where id = new.estorna_id and loja_id = new.loja_id;
    if not found or original.tipo not in ('entrada', 'saida') then
      raise exception 'lancamento_nao_estornavel';
    end if;
    if new.valor_centavos <> -original.valor_centavos or new.forma <> original.forma then
      raise exception 'estorno_diferente_do_original';
    end if;
    -- Estornar um recebimento faz a OS voltar a dever.
    new.os_id := original.os_id;
  end if;
  return new;
end $$;

-- O id vem da tela: repetir um pedido cuja resposta se perdeu não lança duas vezes.
create function privado.lancamento_repetido(p_novo public.lancamentos) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_antigo public.lancamentos;
begin
  select * into v_antigo from public.lancamentos where id = p_novo.id and loja_id = p_novo.loja_id;
  if not found then
    return false;
  end if;
  if (v_antigo.tipo, v_antigo.forma, v_antigo.valor_centavos, v_antigo.motivo, v_antigo.os_id)
    is distinct from (p_novo.tipo, p_novo.forma, p_novo.valor_centavos, p_novo.motivo, p_novo.os_id) then
    raise exception 'lancamento_ja_gravado';
  end if;
  return true;
end $$;

drop function public.lancar_no_caixa(uuid, public.tipo_lancamento, public.forma_pagamento, bigint, text);
create function public.lancar_no_caixa(
  p_loja_id uuid, p_tipo public.tipo_lancamento, p_forma public.forma_pagamento,
  p_valor_centavos bigint, p_motivo text, p_id uuid default gen_random_uuid()
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_novo public.lancamentos;
begin
  perform privado.exigir_loja(p_loja_id);
  if p_tipo is null or p_tipo not in ('entrada', 'saida') then
    raise exception 'tipo_invalido';
  end if;
  if p_valor_centavos is null or p_valor_centavos <= 0 then
    raise exception 'valor_invalido';
  end if;
  v_novo.id := p_id;
  v_novo.loja_id := p_loja_id;
  v_novo.tipo := p_tipo;
  v_novo.forma := p_forma;
  v_novo.valor_centavos := case p_tipo when 'saida' then -p_valor_centavos else p_valor_centavos end;
  v_novo.motivo := btrim(p_motivo);
  if not privado.lancamento_repetido(v_novo) then
    insert into public.lancamentos (id, loja_id, caixa_id, tipo, forma, valor_centavos, motivo)
      values (p_id, p_loja_id, privado.caixa_aberto(p_loja_id), v_novo.tipo, v_novo.forma,
        v_novo.valor_centavos, v_novo.motivo);
  end if;
  return p_id;
end $$;

-- Vale em qualquer situação: há sinal antes do conserto e quem pague depois de levar.
create function public.receber_os(
  p_loja_id uuid, p_os_id uuid, p_forma public.forma_pagamento, p_valor_centavos bigint,
  p_id uuid default gen_random_uuid()
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_novo public.lancamentos;
  v_numero integer;
  v_falta bigint;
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
  select coalesce((select sum(valor_centavos) from public.os_itens
      where loja_id = p_loja_id and os_id = p_os_id and removido_em is null), 0)
    - coalesce((select sum(valor_centavos) from public.lancamentos
      where loja_id = p_loja_id and os_id = p_os_id), 0) into v_falta;
  if p_valor_centavos > v_falta then
    raise exception 'recebimento_maior_que_a_divida';
  end if;
  insert into public.lancamentos (id, loja_id, caixa_id, tipo, forma, valor_centavos, motivo, os_id)
    values (p_id, p_loja_id, privado.caixa_aberto(p_loja_id), v_novo.tipo, v_novo.forma,
      v_novo.valor_centavos, v_novo.motivo, p_os_id);
  return p_id;
end $$;
grant execute on function public.lancar_no_caixa, public.receber_os to authenticated;

create view public.lancamentos_lista with (security_invoker = true) as
  select l.id, l.loja_id, l.caixa_id, l.os_id, l.tipo, l.forma, l.valor_centavos, l.motivo, l.criado_em,
    m.nome as por_nome, o.numero as os_numero,
    exists (select from public.lancamentos e
      where e.loja_id = l.loja_id and e.estorna_id = l.id) as estornado
  from public.lancamentos l
  left join public.membros m on m.loja_id = l.loja_id and m.usuario_id = l.criado_por
  left join public.ordens_servico o on o.loja_id = l.loja_id and o.id = l.os_id;

create view public.caixas_lista with (security_invoker = true) as
  select c.id, c.loja_id, c.aberto_em, c.fechado_em,
    a.nome as aberto_por_nome, f.nome as fechado_por_nome,
    (select sum(diferenca_centavos)::bigint from public.conferencia_do_caixa k
      where k.loja_id = c.loja_id and k.caixa_id = c.id) as diferenca_centavos,
    -- Falta em uma forma e sobra em outra podem somar zero sem que o caixa confira.
    (select bool_and(diferenca_centavos = 0) from public.conferencia_do_caixa k
      where k.loja_id = c.loja_id and k.caixa_id = c.id) as confere
  from public.caixas c
  left join public.membros a on a.loja_id = c.loja_id and a.usuario_id = c.aberto_por
  left join public.membros f on f.loja_id = c.loja_id and f.usuario_id = c.fechado_por;
create index on public.caixas (loja_id, aberto_em desc);
grant select on public.lancamentos_lista, public.caixas_lista to authenticated;
