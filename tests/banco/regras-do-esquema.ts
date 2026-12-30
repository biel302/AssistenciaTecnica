import type { Banco } from "./ajuda";

/**
 * Tabelas sem loja_id. As de referência são iguais para todas as lojas e só
 * leitura. Incluir uma tabela aqui é decidir que os dados dela não têm dono.
 */
const SEM_LOJA_ID = ["lojas"];
const REFERENCIA = ["os_transicoes", "checklist_itens"];

const REGRAS = [
  {
    motivo: "tabela sem RLS: qualquer usuário lê tudo. Use enable row level security.",
    sql: `select relname as alvo from pg_class where relnamespace = 'public'::regnamespace
          and relkind in ('r','p') and not relrowsecurity`,
  },
  {
    motivo: "tabela com RLS e sem política: toda leitura volta vazia, sem erro. Crie a política.",
    sql: `select relname as alvo from pg_class c where relnamespace = 'public'::regnamespace
          and relkind in ('r','p') and not exists (select from pg_policy where polrelid = c.oid)`,
  },
  {
    motivo: "tabela sem loja_id not null: não dá para saber de quem é o dado. Acrescente a coluna.",
    sql: `select relname as alvo from pg_class c where relnamespace = 'public'::regnamespace
          and relkind in ('r','p') and relname <> all ($1) and relname <> all ($2)
          and not exists (select from pg_attribute where attrelid = c.oid and attname = 'loja_id' and attnotnull)`,
  },
  {
    motivo: "política que não filtra por loja. Use loja_id in (select privado.minhas_lojas()).",
    sql: `select tablename || ': ' || policyname as alvo from pg_policies where schemaname = 'public'
          and tablename <> all ($2)
          and (coalesce(qual, 'minhas_lojas') not like '%minhas_lojas%'
            or coalesce(with_check, 'minhas_lojas') not like '%minhas_lojas%')`,
  },
  {
    motivo: "chave estrangeira sem loja_id: aceita apontar para registro de outra loja. Use (loja_id, x_id).",
    sql: `select conrelid::regclass || ': ' || conname as alvo from pg_constraint k
          where contype = 'f' and connamespace = 'public'::regnamespace
          and exists (select from pg_attribute where attrelid = k.conrelid and attname = 'loja_id')
          and exists (select from pg_attribute where attrelid = k.confrelid and attname = 'loja_id')
          and not exists (
            select from unnest(k.conkey, k.confkey) as par(de, para)
            join pg_attribute a on a.attrelid = k.conrelid and a.attnum = par.de and a.attname = 'loja_id'
            join pg_attribute b on b.attrelid = k.confrelid and b.attnum = par.para and b.attname = 'loja_id')`,
  },
  {
    motivo: "acesso sem login (anon). Revogue; tudo aqui exige usuário.",
    sql: `select relname as alvo from pg_class where relnamespace = 'public'::regnamespace
          and relkind in ('r','p','v','m') and has_table_privilege('anon', oid, 'select,insert,update,delete')
          union all
          select proname from pg_proc where pronamespace = 'public'::regnamespace
          and has_function_privilege('anon', oid, 'execute')`,
  },
  {
    motivo: "usuário pode apagar linhas. Registros são cancelados ou estornados, nunca apagados.",
    sql: `select relname as alvo from pg_class where relnamespace = 'public'::regnamespace
          and relkind in ('r','p') and has_table_privilege('authenticated', oid, 'delete,truncate')`,
  },
  {
    motivo: "tabela de referência que o usuário pode alterar: mudaria para todas as lojas. Conceda só select.",
    sql: `select relname as alvo from pg_class where relnamespace = 'public'::regnamespace
          and relname = any ($2) and has_any_column_privilege('authenticated', oid, 'insert,update')`,
  },
  {
    motivo: "view que ignora RLS. Crie com (security_invoker = true); view materializada não serve.",
    sql: `select relname as alvo from pg_class where relnamespace = 'public'::regnamespace
          and (relkind = 'm' or (relkind = 'v'
            and not coalesce(reloptions && array['security_invoker=true','security_invoker=on'], false)))`,
  },
  {
    // Quem o usuário não consegue chamar (só a chave de serviço) fica de fora.
    motivo: "função security definer que não chama privado.exigir_loja, exigir_dono ou exigir_administrador: ela ignora RLS e atende qualquer loja.",
    sql: `select proname as alvo from pg_proc where pronamespace = 'public'::regnamespace
          and prosecdef and has_function_privilege('authenticated', oid, 'execute')
          and prosrc !~ 'perform\\s+privado\\.exigir_(loja|dono|administrador)\\('`,
  },
  {
    motivo: "função security definer sem set search_path = '': pode ser enganada por objeto de mesmo nome.",
    sql: `select proname as alvo from pg_proc
          where pronamespace in ('public'::regnamespace, 'privado'::regnamespace)
          and prosecdef and not coalesce(proconfig @> array['search_path=""'], false)`,
  },
];

export async function violacoesDoEsquema(banco: Banco) {
  const achadas: string[] = [];
  for (const { motivo, sql } of REGRAS) {
    // Os dois parâmetros aparecem sempre, para toda regra aceitar a mesma chamada.
    const { rows } = await banco.query<{ alvo: string }>(
      `with r as (${sql}) select alvo from r where $1::text[] is not null and $2::text[] is not null`,
      [SEM_LOJA_ID, REFERENCIA],
    );
    achadas.push(...rows.map((r) => `${r.alvo}: ${motivo}`));
  }
  return achadas;
}
