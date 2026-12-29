create type public.tipo_aparelho as enum ('celular', 'tablet', 'notebook', 'desktop', 'outro');
create type public.situacao_os as enum (
  'aberta', 'aguardando_aprovacao', 'em_reparo', 'pronta',
  'entregue', 'nao_aprovada', 'sem_solucao', 'cancelada'
);
create type public.momento_checklist as enum ('entrada', 'saida');
create type public.resultado_teste as enum ('nao_testado', 'funciona', 'defeito');

alter table public.lojas add column ultimo_numero_os integer not null default 0
  check (ultimo_numero_os >= 0);

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id),
  nome text not null check (btrim(nome) <> ''),
  telefone text,
  email text,
  cpf_cnpj text check (cpf_cnpj ~ '^(\d{11}|[0-9A-Z]{12}\d{2})$'),
  criado_em timestamptz not null default now(),
  unique (loja_id, id),
  unique (loja_id, cpf_cnpj)
);

-- Referência: quais mudanças de situação existem. É a única fonte desta regra.
create table public.os_transicoes (
  de public.situacao_os not null,
  para public.situacao_os not null,
  exige_motivo boolean not null,
  primary key (de, para)
);
insert into public.os_transicoes (de, para, exige_motivo) values
  ('aberta', 'aguardando_aprovacao', false),
  ('aberta', 'em_reparo', false),
  ('aberta', 'sem_solucao', true),
  ('aberta', 'cancelada', true),
  ('aguardando_aprovacao', 'em_reparo', false),
  ('aguardando_aprovacao', 'nao_aprovada', true),
  ('aguardando_aprovacao', 'cancelada', true),
  ('em_reparo', 'aguardando_aprovacao', false),
  ('em_reparo', 'pronta', false),
  ('em_reparo', 'sem_solucao', true),
  ('em_reparo', 'cancelada', true),
  ('pronta', 'em_reparo', true),
  ('pronta', 'entregue', false),
  ('nao_aprovada', 'em_reparo', true),
  ('sem_solucao', 'em_reparo', true);

-- Referência: o que se testa em cada tipo de aparelho.
create table public.checklist_itens (
  tipo_aparelho public.tipo_aparelho not null,
  item text not null,
  ordem smallint not null,
  primary key (tipo_aparelho, item)
);
insert into public.checklist_itens (tipo_aparelho, item, ordem)
select tipo::public.tipo_aparelho, item, ordem from (values
  ('celular', array['Liga', 'Carrega', 'Tela e vidro', 'Face ID', 'Biometria', 'Chamada', 'Viva-voz',
    'Alto-falante auricular', 'Microfone', 'Sons de chamada', 'Wi-Fi', 'Dados móveis', 'Chip',
    'Cartão de memória', 'Câmera frontal', 'Câmera traseira', 'Flash', 'Sensor de proximidade',
    'Conector de carga', 'Conector de fone', 'Botão power', 'Botão home', 'Botão volume +',
    'Botão volume -', 'Chave de modo silencioso', 'Tampa traseira']),
  ('tablet', array['Liga', 'Carrega', 'Tela e vidro', 'Biometria', 'Microfone', 'Alto-falantes', 'Wi-Fi',
    'Câmera frontal', 'Câmera traseira', 'Conector de carga', 'Conector de fone', 'Botão power',
    'Botões de volume', 'Tampa traseira']),
  ('notebook', array['Liga', 'Carrega', 'Bateria', 'Imagem na tela', 'Teclado', 'Touchpad', 'Wi-Fi',
    'Webcam', 'Microfone', 'Alto-falantes', 'Portas USB', 'Saída de vídeo', 'Dobradiças', 'Carcaça']),
  ('desktop', array['Liga', 'Imagem no monitor', 'Coolers', 'Rede', 'Áudio', 'Portas USB',
    'Saída de vídeo', 'Armazenamento reconhecido', 'Gabinete']),
  ('outro', array['Liga', 'Funções principais', 'Carcaça'])
) as modelo (tipo, itens), unnest(itens) with ordinality as u (item, ordem);

create table public.ordens_servico (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id),
  numero integer not null,
  cliente_id uuid not null,
  tipo_aparelho public.tipo_aparelho not null,
  modelo text not null check (btrim(modelo) <> ''),
  relato text not null check (btrim(relato) <> ''),
  situacao public.situacao_os not null default 'aberta',
  motivo_situacao text,
  aberta_por uuid not null default auth.uid() references auth.users (id),
  aberta_em timestamptz not null default now(),
  -- Quando o aparelho saiu da loja, com ou sem conserto.
  retirado_em timestamptz,
  -- CDC, art. 26: serviço durável tem ao menos 90 dias, contados do fim do serviço.
  garantia_dias integer not null default 90 constraint garantia_minima_legal check (garantia_dias >= 90),
  garantia_ate date generated always as (
    case when situacao = 'entregue'
      then (retirado_em at time zone 'America/Recife')::date + garantia_dias end
  ) stored,
  unique (loja_id, id),
  unique (loja_id, numero),
  unique (loja_id, id, tipo_aparelho),
  foreign key (loja_id, cliente_id) references public.clientes (loja_id, id),
  constraint retirada_coerente check (
    case
      when situacao = 'entregue' then retirado_em is not null
      when situacao in ('nao_aprovada', 'sem_solucao', 'cancelada') then true
      else retirado_em is null
    end
  )
);
create index on public.ordens_servico (loja_id, situacao, aberta_em);
create index on public.ordens_servico (loja_id, cliente_id);

create table public.os_historico (
  id bigint generated always as identity primary key,
  loja_id uuid not null,
  os_id uuid not null,
  situacao public.situacao_os not null,
  motivo text,
  por uuid references auth.users (id),
  em timestamptz not null default now(),
  foreign key (loja_id, os_id) references public.ordens_servico (loja_id, id)
);
create index on public.os_historico (loja_id, os_id, id);

-- As duas chaves impedem item de celular em OS de desktop.
create table public.os_checklist (
  loja_id uuid not null,
  os_id uuid not null,
  tipo_aparelho public.tipo_aparelho not null,
  momento public.momento_checklist not null,
  item text not null,
  resultado public.resultado_teste not null default 'nao_testado',
  primary key (loja_id, os_id, momento, item),
  foreign key (loja_id, os_id, tipo_aparelho)
    references public.ordens_servico (loja_id, id, tipo_aparelho),
  foreign key (tipo_aparelho, item) references public.checklist_itens (tipo_aparelho, item)
);

create trigger nunca_apagar before delete or truncate on public.ordens_servico
  for each statement execute function privado.proibir_alteracao();
create trigger imutavel before update or delete or truncate on public.os_historico
  for each statement execute function privado.proibir_alteracao();
create trigger nunca_apagar before delete or truncate on public.os_checklist
  for each statement execute function privado.proibir_alteracao();

create function privado.validar_situacao_os() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_exige_motivo boolean;
begin
  if tg_op = 'INSERT' then
    if new.situacao <> 'aberta' then
      raise exception 'os_nasce_aberta';
    end if;
    return new;
  end if;
  if (new.loja_id, new.numero, new.aberta_em) is distinct from (old.loja_id, old.numero, old.aberta_em) then
    raise exception 'os_identidade_imutavel';
  end if;
  if old.retirado_em is not null and
    (new.situacao, new.retirado_em, new.garantia_dias)
      is distinct from (old.situacao, old.retirado_em, old.garantia_dias) then
    raise exception 'aparelho_ja_retirado';
  end if;
  if new.situacao <> old.situacao then
    select exige_motivo into v_exige_motivo from public.os_transicoes
      where de = old.situacao and para = new.situacao;
    if not found then
      raise exception 'transicao_invalida: % para %', old.situacao, new.situacao;
    end if;
    if v_exige_motivo and coalesce(btrim(new.motivo_situacao), '') = '' then
      raise exception 'motivo_obrigatorio';
    end if;
  end if;
  return new;
end $$;
create trigger validar_situacao before insert or update on public.ordens_servico
  for each row execute function privado.validar_situacao_os();

create function privado.registrar_historico_os() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.situacao <> old.situacao then
    insert into public.os_historico (loja_id, os_id, situacao, motivo, por)
      values (new.loja_id, new.id, new.situacao, new.motivo_situacao, auth.uid());
  end if;
  return null;
end $$;
create trigger historico after insert or update on public.ordens_servico
  for each row execute function privado.registrar_historico_os();

create function privado.criar_checklist() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.os_checklist (loja_id, os_id, tipo_aparelho, momento, item)
    select new.loja_id, new.id, new.tipo_aparelho, m, i.item
    from public.checklist_itens i
    cross join unnest(enum_range(null::public.momento_checklist)) as m
    where i.tipo_aparelho = new.tipo_aparelho;
  return null;
end $$;
create trigger checklist after insert on public.ordens_servico
  for each row execute function privado.criar_checklist();

-- O checklist impresso é o que o cliente assina: depois disso ele não muda.
create function privado.validar_checklist() returns trigger
language plpgsql set search_path = '' as $$
declare
  os public.ordens_servico;
begin
  select * into os from public.ordens_servico
    where id = new.os_id and loja_id = new.loja_id for share;
  if new.momento = 'entrada' and os.situacao <> 'aberta' then
    raise exception 'checklist_de_entrada_encerrado';
  end if;
  if new.momento = 'saida' and os.retirado_em is not null then
    raise exception 'aparelho_ja_retirado';
  end if;
  return new;
end $$;
create trigger validar before update on public.os_checklist
  for each row execute function privado.validar_checklist();

create function public.abrir_os(
  p_loja_id uuid, p_cliente_id uuid, p_tipo_aparelho public.tipo_aparelho,
  p_modelo text, p_relato text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_numero integer;
  v_id uuid;
begin
  perform privado.exigir_loja(p_loja_id);
  update public.lojas set ultimo_numero_os = ultimo_numero_os + 1
    where id = p_loja_id returning ultimo_numero_os into v_numero;
  insert into public.ordens_servico (loja_id, numero, cliente_id, tipo_aparelho, modelo, relato)
    values (p_loja_id, v_numero, p_cliente_id, p_tipo_aparelho, p_modelo, p_relato)
    returning id into v_id;
  return v_id;
end $$;

-- "entregue" também registra a retirada; a garantia começa aí.
create function public.mudar_situacao_os(
  p_loja_id uuid, p_os_id uuid, p_para public.situacao_os, p_motivo text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_atual public.situacao_os;
begin
  perform privado.exigir_loja(p_loja_id);
  select situacao into v_atual from public.ordens_servico
    where id = p_os_id and loja_id = p_loja_id for update;
  if not found then
    raise exception 'os_nao_encontrada';
  end if;
  if p_para is null or p_para = v_atual then
    raise exception 'transicao_invalida: % para %', v_atual, p_para;
  end if;
  update public.ordens_servico
    set situacao = p_para, motivo_situacao = p_motivo,
      retirado_em = case when p_para = 'entregue' then now() else retirado_em end
    where id = p_os_id and loja_id = p_loja_id;
end $$;

-- Para o aparelho que volta ao cliente sem conserto.
create function public.registrar_retirada_os(p_loja_id uuid, p_os_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_loja(p_loja_id);
  update public.ordens_servico set retirado_em = now()
    where id = p_os_id and loja_id = p_loja_id and retirado_em is null
      and situacao in ('nao_aprovada', 'sem_solucao', 'cancelada');
  if not found then
    raise exception 'retirada_invalida';
  end if;
end $$;

create function public.registrar_teste_os(
  p_loja_id uuid, p_os_id uuid, p_momento public.momento_checklist,
  p_item text, p_resultado public.resultado_teste
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_loja(p_loja_id);
  update public.os_checklist set resultado = p_resultado
    where loja_id = p_loja_id and os_id = p_os_id and momento = p_momento and item = p_item;
  if not found then
    raise exception 'item_fora_do_checklist';
  end if;
end $$;

-- dias_na_loja e garantia são contagens diferentes e nunca se misturam.
create view public.os_lista with (security_invoker = true) as
  select o.id, o.loja_id, o.numero, o.situacao, o.motivo_situacao, o.tipo_aparelho, o.modelo,
    o.aberta_em, o.retirado_em, o.garantia_ate,
    ((coalesce(o.retirado_em, now()) at time zone 'America/Recife')::date
      - (o.aberta_em at time zone 'America/Recife')::date) as dias_na_loja,
    c.id as cliente_id, c.nome as cliente_nome, c.telefone as cliente_telefone
  from public.ordens_servico o
  join public.clientes c on c.loja_id = o.loja_id and c.id = o.cliente_id;

alter table public.clientes enable row level security;
alter table public.os_transicoes enable row level security;
alter table public.checklist_itens enable row level security;
alter table public.ordens_servico enable row level security;
alter table public.os_historico enable row level security;
alter table public.os_checklist enable row level security;

create policy "ver clientes da loja" on public.clientes for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
create policy "cadastrar cliente na loja" on public.clientes for insert to authenticated
  with check (loja_id in (select privado.minhas_lojas()));
create policy "corrigir cliente da loja" on public.clientes for update to authenticated
  using (loja_id in (select privado.minhas_lojas()))
  with check (loja_id in (select privado.minhas_lojas()));
create policy "ver OS da loja" on public.ordens_servico for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
create policy "ver histórico da loja" on public.os_historico for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
create policy "ver checklist da loja" on public.os_checklist for select to authenticated
  using (loja_id in (select privado.minhas_lojas()));
create policy "referência" on public.os_transicoes for select to authenticated using (true);
create policy "referência" on public.checklist_itens for select to authenticated using (true);

grant select on public.clientes, public.os_transicoes, public.checklist_itens,
  public.ordens_servico, public.os_historico, public.os_checklist, public.os_lista to authenticated;
grant insert (loja_id, nome, telefone, email, cpf_cnpj) on public.clientes to authenticated;
grant update (nome, telefone, email, cpf_cnpj) on public.clientes to authenticated;
grant execute on function public.abrir_os, public.mudar_situacao_os,
  public.registrar_retirada_os, public.registrar_teste_os to authenticated;
