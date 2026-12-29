create type public.forma_pagamento as enum
  ('dinheiro', 'cartao_credito', 'cartao_debito', 'link_pagamento', 'pix');
create type public.tipo_lancamento as enum ('abertura', 'entrada', 'saida', 'estorno');

create table public.caixas (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id),
  aberto_por uuid not null default auth.uid() references auth.users (id),
  aberto_em timestamptz not null default now(),
  fechado_por uuid references auth.users (id),
  fechado_em timestamptz,
  unique (loja_id, id),
  check ((fechado_em is null) = (fechado_por is null))
);
create unique index um_caixa_aberto_por_loja on public.caixas (loja_id) where fechado_em is null;

-- valor_centavos tem sinal: entrada positiva, saída negativa. O saldo é a soma.
create table public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  caixa_id uuid not null,
  tipo public.tipo_lancamento not null,
  forma public.forma_pagamento not null,
  valor_centavos bigint not null,
  motivo text not null check (btrim(motivo) <> ''),
  estorna_id uuid,
  criado_por uuid not null default auth.uid() references auth.users (id),
  criado_em timestamptz not null default now(),
  unique (loja_id, id),
  constraint estornado_uma_vez unique (estorna_id),
  foreign key (loja_id, caixa_id) references public.caixas (loja_id, id),
  foreign key (loja_id, estorna_id) references public.lancamentos (loja_id, id),
  check ((tipo = 'estorno') = (estorna_id is not null)),
  constraint sinal_do_valor check (
    case tipo
      when 'saida' then valor_centavos < 0
      when 'estorno' then valor_centavos <> 0
      else valor_centavos > 0
    end
  )
);
create index on public.lancamentos (loja_id, caixa_id, criado_em);

create table public.contagens (
  loja_id uuid not null,
  caixa_id uuid not null,
  forma public.forma_pagamento not null,
  contado_centavos bigint not null check (contado_centavos >= 0),
  primary key (loja_id, caixa_id, forma),
  foreign key (loja_id, caixa_id) references public.caixas (loja_id, id)
);

-- As regras ficam em gatilhos porque valem também para a chave de serviço e
-- para qualquer função criada depois.
create function privado.proibir_alteracao() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'registro_imutavel: % não aceita %', tg_table_name, tg_op
    using hint = 'Corrija com um novo registro: estorno no caixa, cancelamento na OS.';
end $$;

create trigger imutavel before update or delete or truncate on public.lancamentos
  for each statement execute function privado.proibir_alteracao();
create trigger imutavel before update or delete or truncate on public.contagens
  for each statement execute function privado.proibir_alteracao();
create trigger nunca_apagar before delete or truncate on public.caixas
  for each statement execute function privado.proibir_alteracao();

create function privado.proteger_caixa_fechado() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.fechado_em is not null then
    raise exception 'caixa_ja_fechado';
  end if;
  return new;
end $$;
create trigger fechado_nao_reabre before update on public.caixas
  for each row execute function privado.proteger_caixa_fechado();

create function privado.validar_lancamento() returns trigger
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
  end if;
  return new;
end $$;
create trigger validar before insert on public.lancamentos
  for each row execute function privado.validar_lancamento();

create function privado.caixa_aberto(p_loja_id uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  select id into v_id from public.caixas where loja_id = p_loja_id and fechado_em is null;
  if v_id is null then
    raise exception 'caixa_fechado';
  end if;
  return v_id;
end $$;

create function public.abrir_caixa(p_loja_id uuid, p_fundo_centavos bigint) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.exigir_loja(p_loja_id);
  if p_fundo_centavos is null or p_fundo_centavos < 0 then
    raise exception 'valor_invalido';
  end if;
  insert into public.caixas (loja_id) values (p_loja_id)
    on conflict (loja_id) where fechado_em is null do nothing returning id into v_id;
  if v_id is null then
    raise exception 'caixa_ja_aberto';
  end if;
  if p_fundo_centavos > 0 then
    insert into public.lancamentos (loja_id, caixa_id, tipo, forma, valor_centavos, motivo)
      values (p_loja_id, v_id, 'abertura', 'dinheiro', p_fundo_centavos, 'Fundo de abertura');
  end if;
  return v_id;
end $$;

create function public.lancar_no_caixa(
  p_loja_id uuid, p_tipo public.tipo_lancamento, p_forma public.forma_pagamento,
  p_valor_centavos bigint, p_motivo text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.exigir_loja(p_loja_id);
  if p_tipo is null or p_tipo not in ('entrada', 'saida') then
    raise exception 'tipo_invalido';
  end if;
  if p_valor_centavos is null or p_valor_centavos <= 0 then
    raise exception 'valor_invalido';
  end if;
  insert into public.lancamentos (loja_id, caixa_id, tipo, forma, valor_centavos, motivo)
    values (p_loja_id, privado.caixa_aberto(p_loja_id), p_tipo, p_forma,
      case p_tipo when 'saida' then -p_valor_centavos else p_valor_centavos end, p_motivo)
    returning id into v_id;
  return v_id;
end $$;

-- O estorno entra no caixa aberto agora, mesmo que o original seja de outro dia.
create function public.estornar_lancamento(p_loja_id uuid, p_lancamento_id uuid, p_motivo text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  original public.lancamentos;
  v_id uuid;
begin
  perform privado.exigir_loja(p_loja_id);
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

-- p_contado: {"dinheiro": 1000, "pix": 0, ...} com todas as formas, em centavos.
create function public.fechar_caixa(p_loja_id uuid, p_contado jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform privado.exigir_loja(p_loja_id);
  v_id := privado.caixa_aberto(p_loja_id);
  if exists (
    select from unnest(enum_range(null::public.forma_pagamento)) as f
    where jsonb_typeof(p_contado -> f::text) is distinct from 'number'
  ) then
    raise exception 'contagem_incompleta';
  end if;
  update public.caixas set fechado_em = now(), fechado_por = auth.uid() where id = v_id;
  insert into public.contagens (loja_id, caixa_id, forma, contado_centavos)
    select p_loja_id, v_id, f, (p_contado ->> f::text)::bigint
    from unnest(enum_range(null::public.forma_pagamento)) as f;
  return v_id;
end $$;

create view public.conferencia_do_caixa with (security_invoker = true) as
  select c.loja_id, c.id as caixa_id, f.forma,
    coalesce(l.esperado, 0)::bigint as esperado_centavos,
    k.contado_centavos,
    k.contado_centavos - coalesce(l.esperado, 0)::bigint as diferenca_centavos
  from public.caixas c
  cross join unnest(enum_range(null::public.forma_pagamento)) as f (forma)
  left join lateral (
    select sum(valor_centavos) as esperado from public.lancamentos
    where loja_id = c.loja_id and caixa_id = c.id and forma = f.forma
  ) l on true
  left join public.contagens k
    on k.loja_id = c.loja_id and k.caixa_id = c.id and k.forma = f.forma;

alter table public.caixas enable row level security;
alter table public.lancamentos enable row level security;
alter table public.contagens enable row level security;
create policy "ver o caixa da loja" on public.caixas for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
create policy "ver os lançamentos da loja" on public.lancamentos for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
create policy "ver as contagens da loja" on public.contagens for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));

grant select on public.caixas, public.lancamentos, public.contagens, public.conferencia_do_caixa
  to authenticated;
grant execute on function
  public.abrir_caixa, public.lancar_no_caixa, public.estornar_lancamento, public.fechar_caixa
  to authenticated;
