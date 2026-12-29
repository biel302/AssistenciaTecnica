import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const raiz = new URL("../", import.meta.url);

/** Servidor Postgres descartável; nunca aponte para um banco com dados. */
export const servidor =
  process.env.TESTE_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:54329/postgres";

async function executar(url, acao) {
  const cliente = new pg.Client({ connectionString: url });
  await cliente.connect();
  try {
    return await acao(cliente);
  } finally {
    await cliente.end();
  }
}

/**
 * Cria um banco novo com o mínimo que o Supabase oferece e aplica todas as
 * migrações, na ordem. Só apaga o banco que ele mesmo criou.
 */
export async function criarBancoTemporario() {
  const nome = `teste_${randomUUID().replaceAll("-", "")}`;
  await executar(servidor, (c) => c.query(`create database ${nome}`));
  const destino = new URL(servidor);
  destino.pathname = `/${nome}`;
  const url = destino.toString();
  const apagar = () =>
    executar(servidor, (c) => c.query(`drop database if exists ${nome} with (force)`));

  try {
    await executar(url, async (c) => {
      await c.query(await readFile(new URL("supabase/ambiente-de-teste.sql", raiz), "utf8"));
      const pasta = new URL("supabase/migrations/", raiz);
      const migracoes = (await readdir(pasta)).filter((f) => f.endsWith(".sql")).sort();
      for (const arquivo of migracoes) {
        try {
          await c.query(await readFile(new URL(arquivo, pasta), "utf8"));
        } catch (causa) {
          throw new Error(`Migração ${arquivo} falhou: ${causa.message}`, { cause: causa });
        }
      }
    });
  } catch (erro) {
    await apagar();
    throw erro;
  }
  return { url, apagar };
}
