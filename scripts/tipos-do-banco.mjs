// Gera src/platform/banco.types.ts a partir das migrações.
// Com --conferir, falha se o arquivo salvo estiver diferente do banco.
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { criarBancoTemporario } from "./banco-temporario.mjs";

const arquivo = new URL("../src/platform/banco.types.ts", import.meta.url);
const gerador = fileURLToPath(
  new URL("../node_modules/@supabase/postgres-meta/dist/server/server.js", import.meta.url),
);

const banco = await criarBancoTemporario();
let tipos;
try {
  const { stdout } = await promisify(execFile)(process.execPath, [gerador], {
    env: {
      ...process.env,
      PG_META_DB_URL: banco.url,
      PG_META_GENERATE_TYPES: "typescript",
      PG_META_GENERATE_TYPES_INCLUDED_SCHEMAS: "public",
      PG_META_GENERATE_TYPES_DETECT_ONE_TO_ONE_RELATIONSHIPS: "true",
    },
    maxBuffer: 16 * 1024 * 1024,
  });
  tipos = stdout;
} finally {
  await banco.apagar();
}
if (!tipos.includes("export type Database")) throw new Error("O gerador não devolveu os tipos.");

if (process.argv.includes("--conferir")) {
  const salvo = await readFile(arquivo, "utf8").catch(() => "");
  if (salvo !== tipos) {
    console.error(
      "src/platform/banco.types.ts não corresponde às migrações: o TypeScript está conferindo um banco que não existe. Rode `npm run banco:tipos` e inclua o arquivo no commit.",
    );
    process.exit(1);
  }
  console.log("Tipos do banco em dia.");
} else {
  await writeFile(arquivo, tipos);
  console.log("Tipos do banco gerados.");
}
