import { expect, test } from "vitest";
import { desfazendo } from "./ajuda";
import { violacoesDoEsquema } from "./regras-do-esquema";

test("nenhuma tabela, view ou função fura a separação entre lojas", () =>
  desfazendo(async (banco) => {
    expect(await violacoesDoEsquema(banco)).toEqual([]);
  }));

const certa = `
  create table public.prova (id uuid primary key, loja_id uuid not null references public.lojas (id), unique (loja_id, id));
  alter table public.prova enable row level security;
  create policy p on public.prova for select to authenticated using (loja_id in (select privado.minhas_lojas_desde('atendente')));
  grant select on public.prova to authenticated;`;

test("aceita uma tabela feita do jeito certo", () =>
  desfazendo(async (banco) => {
    await banco.query(certa);
    expect(await violacoesDoEsquema(banco)).toEqual([]);
  }));

test.each([
  ["tabela sem RLS", "create table public.x (loja_id uuid not null)"],
  ["sem política", "create table public.x (loja_id uuid not null); alter table public.x enable row level security"],
  ["sem loja_id not null", "create table public.x (loja_id uuid)"],
  ["não filtra por loja", "create policy aberta on public.prova for select to authenticated using (true)"],
  ["não filtra por loja", "create policy aberta on public.prova for update to authenticated using (loja_id in (select privado.minhas_lojas())) with check (true)"],
  ["estrangeira sem loja_id", "create table public.x (loja_id uuid not null, prova_id uuid references public.prova (id))"],
  ["sem login", "grant select on public.prova to anon"],
  ["sem login", "create function public.x() returns int language sql as 'select 1'; grant execute on function public.x() to anon"],
  ["apagar linhas", "grant delete on public.prova to authenticated"],
  ["view interna que ignora RLS", "create view privado.x as select * from public.prova; grant select on privado.x to authenticated"],
  ["view que ignora RLS", "create view public.x as select * from public.prova"],
  ["não chama privado.exigir_loja", "create function public.x() returns int language sql security definer set search_path = '' as 'select 1'; grant execute on function public.x() to authenticated"],
  ["aberta a toda a equipe", "create function public.x(p uuid) returns void language plpgsql security definer set search_path = '' as 'begin perform privado.exigir_loja(p); end'; grant execute on function public.x(uuid) to authenticated"],
  ["visível a toda a equipe", "alter policy p on public.prova using (loja_id in (select privado.minhas_lojas()))"],
  ["lendo uma view da tela", "create function privado.x() returns bigint language sql as 'select max(falta_centavos) from public.os_saldos'"],
  ["sem set search_path", "create function privado.x() returns int language sql security definer as 'select 1'"],
])("reprova: %s — %s", (motivo, sql) =>
  desfazendo(async (banco) => {
    await banco.query(certa);
    await banco.query(sql);
    expect((await violacoesDoEsquema(banco)).join("\n")).toContain(motivo);
  }),
);
