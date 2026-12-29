-- Nada nasce acessível: cada tabela e função concede só o que precisa.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- Funções internas; este esquema não é exposto pela API.
create schema privado;
grant usage on schema privado to authenticated;

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (btrim(nome) <> ''),
  criada_em timestamptz not null default now()
);

create table public.membros (
  loja_id uuid not null references public.lojas (id),
  usuario_id uuid not null references auth.users (id),
  primary key (loja_id, usuario_id)
);
create index on public.membros (usuario_id);

create function privado.minhas_lojas() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select loja_id from public.membros where usuario_id = (select auth.uid())
$$;
grant execute on function privado.minhas_lojas() to authenticated;

-- Toda função security definer exposta chama isto antes de qualquer coisa,
-- porque ela ignora as políticas de acesso.
create function privado.exigir_loja(p_loja_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_loja_id is null or p_loja_id not in (select privado.minhas_lojas()) then
    raise exception 'sem_acesso_a_loja' using errcode = '42501';
  end if;
end $$;

alter table public.lojas enable row level security;
alter table public.membros enable row level security;

create policy "ver as próprias lojas" on public.lojas for select to authenticated
  using (id in (select privado.minhas_lojas()));
create policy "ver a equipe das próprias lojas" on public.membros for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));

grant select on public.lojas, public.membros to authenticated;
