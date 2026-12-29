-- O que identifica a loja nos papéis entregues ao cliente. CPF: quem trabalha sem CNPJ.
alter table public.lojas
  add constraint nome_curto check (length(nome) <= 80),
  add column cpf_cnpj text check (cpf_cnpj ~ '^(\d{11}|[0-9A-Z]{12}\d{2})$'),
  add column telefone text check (telefone ~ '^\d{10,11}$'),
  add column endereco text check (btrim(endereco) <> '' and length(endereco) <= 200);

create policy "mudar os dados das próprias lojas" on public.lojas for update to authenticated
  using (id in (select privado.minhas_lojas()))
  with check (id in (select privado.minhas_lojas()));
-- Por coluna: a numeração das OS não muda por aqui.
grant update (nome, cpf_cnpj, telefone, endereco) on public.lojas to authenticated;
