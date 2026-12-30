// Enche o Supabase LOCAL com dados fictícios, para testar as telas e o desempenho.
// Uso: node scripts/dados-de-exemplo.mjs [quantidade de OS]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import pg from "pg";

const quantidade = Number(process.argv[2] ?? 60);
const local = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
);
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(local.API_URL)) {
  throw new Error("Este script apaga e recria dados: só roda no Supabase local.");
}
const banco = new pg.Client(local.DB_URL);
await banco.connect();

const SENHA = "senha-de-teste";
async function criarUsuario(email) {
  const resposta = await fetch(`${local.API_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: local.SERVICE_ROLE_KEY, authorization: `Bearer ${local.SERVICE_ROLE_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ email, password: SENHA, email_confirm: true }),
  });
  if (!resposta.ok) throw new Error(`Usuário não criado: ${await resposta.text()}. Rode "npx supabase db reset" antes.`);
  return (await resposta.json()).id;
}
const [ana, gil, beto, teo, operador] = await Promise.all(["ana", "gil", "beto", "teo", "operador"].map((n) => criarUsuario(`${n}@exemplo.test`)));

await banco.query("begin");
const virar = (usuario) =>
  banco.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: usuario, role: "authenticated" })]);
const pedir = async (sql, valores = []) => (await banco.query(sql, valores)).rows[0].v;
await banco.query("insert into privado.administradores values ($1)", [operador]);
await virar(operador);
const conviteDeLoja = await pedir("select public.criar_convite_de_loja() as v");
await virar(ana);
const loja = await pedir("select public.criar_loja('Loja Centro', 'Ana', $1) as v", [conviteDeLoja]);
for (const [pessoa, nome, papel] of [[gil, "Gil", "gerente"], [beto, "Beto", "atendente"], [teo, "Téo", "tecnico"]]) {
  await virar(ana);
  const convite = await pedir("select public.criar_convite($1, $2) as v", [loja, papel]);
  await virar(pessoa);
  await banco.query("select public.aceitar_convite($1, $2)", [convite, nome]);
}
await virar(ana);
await banco.query(
  "update public.lojas set ultimo_numero_os = 11000, cpf_cnpj = '11222333000181', telefone = '8135550142', endereco = 'Rua do Exemplo, 100, Centro, Recife - PE' where id = $1",
  [loja],
);
await banco.query(
  `do $$ declare
     loja uuid := '${loja}'; n int; os uuid; caminho public.situacao_os[]; passo public.situacao_os; p int;
     nomes text[] := array['Otávio Lins','Marina Alves','Rafael Nunes','Cíntia Rocha','Paulo Teixeira','Lúcia Barros','Diego Santana','Helena Prado','Igor Matos','Bianca Farias'];
     aparelhos text[] := array['Desktop gamer','Galaxy A54','Inspiron 15','iPhone 12','Moto G84','Galaxy Tab S6','Redmi Note 11','IdeaPad 3','Controle de videogame','Aspire 5'];
     tipos public.tipo_aparelho[] := array['desktop','celular','notebook','celular','celular','tablet','celular','notebook','outro','notebook'];
     relatos text[] := array['Liga, mas não aparece imagem e faz barulho no cooler.','Tela trincada depois de queda, toque falhando.','Não carrega, só liga na tomada.','Não sai som na ligação.','Molhou e não liga mais.','Conector de carga frouxo.','Reinicia sozinho.','Teclas não respondem.','Analógico puxando para o lado.','Desliga sozinho depois de uns 10 minutos.'];
   begin
     perform public.abrir_caixa(loja, 15000);
     for n in 1..${quantidade} loop
       p := 1 + (n % 10);
       select id into os from public.abrir_os(loja, tipos[p], aparelhos[p], relatos[p], '{"Liga":"funciona"}',
         p_cliente_nome => nomes[p], p_cliente_telefone => '8190555' || lpad((n % 10000)::text, 4, '0'),
         p_numero_serie => '35' || lpad(n::text, 13, '0'), p_acessorios => case when n % 3 = 0 then 'Carregador e capinha' else '' end,
         p_prazo => case when n % 4 = 0 then '' else ((now() at time zone 'America/Recife')::date + 1 + n % 6)::text end,
         p_senha => case when n % 2 = 0 then '1-2-5-8' else '' end);
       perform public.adicionar_item_os(loja, os, 'servico', 'Mão de obra', 9000);
       perform public.adicionar_item_os(loja, os, 'peca', 'Peça de reposição', 8900 + n);
       caminho := case
         when n > ${quantidade} - 24 then (array['{}','{aguardando_aprovacao}','{em_reparo}','{em_reparo,pronta}','{aguardando_aprovacao,nao_aprovada}','{sem_solucao}'])[1 + n % 6]
         when n % 9 = 0 then '{cancelada}' when n % 7 = 0 then '{sem_solucao}' else '{em_reparo,pronta,entregue}' end::public.situacao_os[];
       foreach passo in array caminho loop
         perform public.mudar_situacao_os(loja, os, passo, 'Combinado com o cliente.');
       end loop;
       if n > ${quantidade} - 40 and caminho[array_upper(caminho, 1)] = 'entregue' then
         perform public.receber_os(loja, os, (enum_range(null::public.forma_pagamento))[1 + n % 5], 17900 + n);
       end if;
       if n <= ${quantidade} - 24 and caminho[array_upper(caminho, 1)] in ('cancelada','sem_solucao') then
         perform public.registrar_retirada_os(loja, os);
       end if;
     end loop;
     perform public.lancar_no_caixa(loja, 'saida', 'dinheiro', 2350, 'Café e água');
   end $$`,
);
// Espalha as datas. Só aqui, em dados fictícios, as travas do banco são desligadas.
await banco.query("set local session_replication_role = replica");
await banco.query(
  `with t as (select id, greatest(0, (max(numero) over () - numero)) * interval '14 hours' as recuo, numero % 11 as permanencia from public.ordens_servico)
   update public.ordens_servico o set aberta_em = now() - t.recuo,
     retirado_em = case when o.retirado_em is null then null else least(now(), now() - t.recuo + t.permanencia * interval '1 day') end
   from t where t.id = o.id`,
);
await banco.query("update public.ordens_servico set prazo = (aberta_em at time zone 'America/Recife')::date + 1 + numero % 6 where prazo is not null");
await banco.query("update public.os_historico h set em = o.aberta_em from public.ordens_servico o where o.id = h.os_id");
await banco.query("commit");
await banco.query("analyze");
await banco.end();
writeFileSync(".env.local", `SUPABASE_URL=${local.API_URL}\nSUPABASE_PUBLISHABLE_KEY=${local.PUBLISHABLE_KEY}\n`);
console.log(`${quantidade} OS criadas. Senha ${SENHA} para ana@exemplo.test (dona), gil@exemplo.test (gerente), beto@exemplo.test (atendente), teo@exemplo.test (técnico) e operador@exemplo.test (administração).`);
