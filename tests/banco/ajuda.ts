import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, expect, inject } from "vitest";

pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export type Banco = pg.Client;

let cliente: Banco | undefined;
beforeAll(async () => {
  cliente = new pg.Client({ connectionString: inject("bancoUrl") });
  await cliente.connect();
});
afterAll(async () => {
  await cliente?.end();
});

/** Roda o teste em uma transação que é sempre desfeita. */
export async function desfazendo(acao: (banco: Banco) => Promise<void>) {
  if (!cliente) throw new Error("Banco de teste não conectado.");
  await cliente.query("begin");
  try {
    await acao(cliente);
  } finally {
    await cliente.query("rollback");
  }
}

export async function entrarComo(banco: Banco, usuarioId: string) {
  await banco.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: usuarioId }),
  ]);
  await banco.query("set local role authenticated");
}

export async function virarAdministrador(banco: Banco) {
  await banco.query("reset role");
}

/** Cria uma loja com um membro. Precisa rodar como administrador. */
export async function criarLoja(banco: Banco) {
  const lojaId = randomUUID();
  const usuarioId = randomUUID();
  await banco.query("insert into auth.users (id) values ($1)", [usuarioId]);
  await banco.query("insert into public.lojas (id, nome) values ($1, 'Loja')", [lojaId]);
  await banco.query("insert into public.membros (loja_id, usuario_id, nome, papel) values ($1, $2, 'Ana', 'dono')", [lojaId, usuarioId]);
  return { lojaId, usuarioId };
}

/** Mensagem do erro da consulta, ou null se ela passou. A transação continua utilizável. */
export async function erroDe(banco: Banco, sql: string, valores: unknown[] = []) {
  await banco.query("savepoint tentativa");
  try {
    await banco.query(sql, valores);
    await banco.query("release savepoint tentativa");
    return null;
  } catch (erro) {
    await banco.query("rollback to savepoint tentativa");
    return erro instanceof Error ? erro.message : String(erro);
  }
}

/** Diz quem é a pessoa desta conexão, fora de uma transação. */
export async function identificar(banco: Banco, usuarioId: string) {
  await banco.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: usuarioId })]);
}

/**
 * Duas pessoas ao mesmo tempo. A primeira conexão abre uma transação e faz a parte dela;
 * `esperar` roda o pedido na segunda, confirma que ele ficou na fila, conclui a primeira e
 * devolve "passou" ou o erro. O que é gravado fica no banco de teste.
 */
export async function emDuasConexoes(
  acao: (conexoes: [Banco, Banco], esperar: (sql: string, valores: unknown[]) => Promise<string>) => Promise<void>,
) {
  const a = new pg.Client({ connectionString: inject("bancoUrl") });
  const b = new pg.Client({ connectionString: inject("bancoUrl") });
  await Promise.all([a.connect(), b.connect()]);
  try {
    const { rows } = await b.query<{ pid: number }>("select pg_backend_pid() as pid");
    await acao([a, b], async (sql, valores) => {
      const tardio = b.query(sql, valores).then(() => "passou", (e: unknown) => String(e));
      await expect
        .poll(async () => (await a.query("select from pg_locks where not granted and pid = $1", [rows[0]?.pid])).rowCount)
        .toBeGreaterThan(0);
      await a.query("commit");
      return tardio;
    });
  } finally {
    await Promise.all([a.end(), b.end()]);
  }
}
