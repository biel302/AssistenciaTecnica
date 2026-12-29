import pg from "pg";
import { expect, inject, test } from "vitest";
import { type Banco, criarLoja, desfazendo, entrarComo, erroDe, virarAdministrador } from "./ajuda";

async function lancar(banco: Banco, lojaId: string, tipo: string, forma: string, valor: number) {
  const { rows } = await banco.query<{ id: string }>(
    "select public.lancar_no_caixa($1, $2, $3, $4, 'motivo') as id",
    [lojaId, tipo, forma, valor],
  );
  return rows[0]?.id;
}

const contado = (dinheiro: number) =>
  JSON.stringify({ dinheiro, cartao_credito: 0, cartao_debito: 0, link_pagamento: 0, pix: 500 });

const comCaixaAberto = (acao: (banco: Banco, lojaId: string) => Promise<void>) =>
  desfazendo(async (banco) => {
    const { lojaId, usuarioId } = await criarLoja(banco);
    await entrarComo(banco, usuarioId);
    await banco.query("select public.abrir_caixa($1, 10000)", [lojaId]);
    await acao(banco, lojaId);
  });

test("o fechamento compara o contado com a soma dos lançamentos", () =>
  comCaixaAberto(async (banco, lojaId) => {
    await lancar(banco, lojaId, "entrada", "dinheiro", 5000);
    await lancar(banco, lojaId, "saida", "dinheiro", 2000);
    await lancar(banco, lojaId, "entrada", "pix", 500);
    await banco.query("select public.fechar_caixa($1, $2)", [lojaId, contado(12900)]);
    const { rows } = await banco.query(
      `select forma, esperado_centavos, contado_centavos, diferenca_centavos
       from public.conferencia_do_caixa where forma in ('dinheiro', 'pix') order by forma`,
    );
    expect(rows).toEqual([
      { forma: "dinheiro", esperado_centavos: 13000, contado_centavos: 12900, diferenca_centavos: -100 },
      { forma: "pix", esperado_centavos: 500, contado_centavos: 500, diferenca_centavos: 0 },
    ]);
  }));

test("lançamento registra quem fez", () =>
  comCaixaAberto(async (banco) => {
    const { rows } = await banco.query("select from public.lancamentos where criado_por = auth.uid()");
    expect(rows).toHaveLength(1);
  }));

test.each(["update public.lancamentos set valor_centavos = 1", "delete from public.lancamentos", "truncate public.contagens"])(
  "nem o administrador consegue: %s",
  (sql) =>
    comCaixaAberto(async (banco) => {
      expect(await erroDe(banco, sql)).toContain("permission denied");
      await virarAdministrador(banco);
      expect(await erroDe(banco, sql)).toContain("registro_imutavel");
    }),
);

test("estorno anula o original uma única vez", () =>
  comCaixaAberto(async (banco, lojaId) => {
    const id = await lancar(banco, lojaId, "saida", "dinheiro", 2000);
    const estornar = "select public.estornar_lancamento($1, $2, 'errei')";
    expect(await erroDe(banco, estornar, [lojaId, id])).toBeNull();
    const { rows } = await banco.query("select sum(valor_centavos)::bigint as saldo from public.lancamentos");
    expect(rows).toEqual([{ saldo: 10000 }]);
    expect(await erroDe(banco, estornar, [lojaId, id])).toContain("lancamento_ja_estornado");
  }));

test("não abre dois caixas e não lança em caixa fechado", () =>
  comCaixaAberto(async (banco, lojaId) => {
    expect(await erroDe(banco, "select public.abrir_caixa($1, 0)", [lojaId])).toContain("caixa_ja_aberto");
    await banco.query("select public.fechar_caixa($1, $2)", [lojaId, contado(10000)]);
    const lancamento = "select public.lancar_no_caixa($1, 'entrada', 'pix', 1, 'x')";
    expect(await erroDe(banco, lancamento, [lojaId])).toContain("caixa_fechado");
    expect(await erroDe(banco, "select public.abrir_caixa($1, 0)", [lojaId])).toBeNull();
  }));

test("caixa fechado não reabre nem pelo administrador", () =>
  comCaixaAberto(async (banco, lojaId) => {
    await banco.query("select public.fechar_caixa($1, $2)", [lojaId, contado(10000)]);
    await virarAdministrador(banco);
    expect(
      await erroDe(banco, "update public.caixas set fechado_em = null, fechado_por = null where loja_id = $1", [lojaId]),
    ).toContain("caixa_ja_fechado");
  }));

test.each([
  ["valor_invalido", "select public.lancar_no_caixa($1, 'saida', 'pix', -5, 'x')"],
  ["valor_invalido", "select public.lancar_no_caixa($1, 'entrada', 'pix', 0, 'x')"],
  ["tipo_invalido", "select public.lancar_no_caixa($1, 'abertura', 'pix', 5, 'x')"],
  ["motivo", "select public.lancar_no_caixa($1, 'saida', 'pix', 5, '  ')"],
  ["contagem_incompleta", `select public.fechar_caixa($1, '{"dinheiro": 1}')`],
])("recusa com %s: %s", (motivo, sql) =>
  comCaixaAberto(async (banco, lojaId) => {
    expect(await erroDe(banco, sql, [lojaId])).toContain(motivo);
  }),
);

test("usuário de outra loja não vê nem mexe no caixa", () =>
  comCaixaAberto(async (banco, lojaId) => {
    await virarAdministrador(banco);
    const intruso = await criarLoja(banco);
    await entrarComo(banco, intruso.usuarioId);
    expect((await banco.query("select from public.lancamentos")).rows).toHaveLength(0);
    expect((await banco.query("select from public.conferencia_do_caixa")).rows).toHaveLength(0);
    for (const sql of [
      "select public.abrir_caixa($1, 0)",
      "select public.lancar_no_caixa($1, 'saida', 'pix', 5, 'x')",
      "select public.estornar_lancamento($1, gen_random_uuid(), 'x')",
      "select public.fechar_caixa($1, '{}')",
    ]) {
      expect(await erroDe(banco, sql, [lojaId])).toContain("sem_acesso_a_loja");
    }
  }));

test("lançamento e fechamento simultâneos não deixam dinheiro fora da conta", async () => {
  // Duas conexões de verdade; os dados ficam no banco temporário, que é apagado no fim.
  const conexoes = [0, 1].map(() => new pg.Client({ connectionString: inject("bancoUrl") }));
  const [a, b] = conexoes;
  if (!a || !b) throw new Error("sem conexões");
  await Promise.all(conexoes.map((c) => c.connect()));
  try {
    const { lojaId, usuarioId } = await criarLoja(a);
    for (const c of conexoes) {
      await c.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: usuarioId })]);
    }
    await a.query("select public.abrir_caixa($1, 0)", [lojaId]);
    await a.query("begin");
    await a.query("select public.fechar_caixa($1, $2)", [lojaId, contado(0)]);
    const tardio = b
      .query("select public.lancar_no_caixa($1, 'entrada', 'pix', 5, 'x')", [lojaId])
      .then(() => "gravou", (e: unknown) => String(e));
    // Só confirma o fechamento depois que o lançamento estiver esperando por ele.
    await expect
      .poll(async () => (await a.query("select from pg_locks where not granted and pid = $1", [pidDe(b)])).rowCount)
      .toBeGreaterThan(0);
    await a.query("commit");
    expect(await tardio).toContain("caixa_fechado");
  } finally {
    await Promise.all(conexoes.map((c) => c.end()));
  }
});

function pidDe(conexao: pg.Client) {
  return (conexao as pg.Client & { processID: number }).processID;
}
