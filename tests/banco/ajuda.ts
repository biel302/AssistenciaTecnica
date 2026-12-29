import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, inject } from "vitest";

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
  await banco.query("insert into public.membros values ($1, $2, 'Ana')", [lojaId, usuarioId]);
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
