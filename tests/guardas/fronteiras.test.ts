import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, expect, test } from "vitest";

const pastas: string[] = [];
afterEach(async () => {
  await Promise.all(pastas.splice(0).map((p) => rm(p, { recursive: true })));
});

/** Monta um projeto mínimo e devolve o que a regra de fronteiras diz dele. */
async function conferir(arquivos: Record<string, string>) {
  const pasta = await mkdtemp(join(tmpdir(), "fronteiras-"));
  pastas.push(pasta);
  await symlink(resolve("node_modules"), join(pasta, "node_modules"));
  await writeFile(
    join(pasta, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { paths: { "@/*": ["./src/*"] } } }),
  );
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const destino = join(pasta, nome);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, conteudo);
  }
  return new Promise<{ ok: boolean; saida: string }>((pronto) => {
    execFile(
      resolve("node_modules/.bin/depcruise"),
      [
        "--config",
        resolve(".dependency-cruiser.cjs"),
        "--output-type",
        "err-long",
        "src",
      ],
      { cwd: pasta },
      (erro, stdout, stderr) => {
        pronto({ ok: erro === null, saida: stdout + stderr });
      },
    );
  });
}

const base = {
  "src/platform/banco.ts": "export const banco = 1;",
  "src/modules/caixa/lib/saldo.ts": "export const saldo = 1;",
  "src/modules/caixa/index.ts": `import { banco } from "@/platform/banco"; import { saldo } from "./lib/saldo"; export const caixa = saldo + banco;`,
  "src/modules/os/index.ts": `import { caixa } from "@/modules/caixa"; export const os = caixa;`,
  "src/app/page.tsx": `import { os } from "@/modules/os"; export default os;`,
};

test("aceita app -> modules -> platform pelas entradas públicas", async () => {
  const { ok, saida } = await conferir(base);
  expect(saida).toContain("no dependency violations");
  expect(ok).toBe(true);
});

test.each([
  ["modulo-so-pela-entrada", "src/app/page.tsx", `import "@/modules/caixa/lib/saldo";`],
  ["modulo-nao-invade-outro", "src/modules/os/index.ts", `import "@/modules/caixa/lib/saldo";`],
  ["tela-nao-acessa-banco", "src/app/page.tsx", `import "@/platform/banco";`],
  ["tela-nao-acessa-banco", "src/app/page.tsx", `import "@supabase/supabase-js";`],
  ["supabase-so-na-plataforma", "src/modules/os/index.ts", `import "@supabase/supabase-js";`],
  ["dependencia-aponta-para-baixo", "src/modules/caixa/lib/saldo.ts", `import "@/app/page";`],
  ["plataforma-nao-conhece-modulos", "src/platform/banco.ts", `import "@/modules/os";`],
  ["sem-ciclo", "src/modules/caixa/lib/saldo.ts", `import "@/modules/os";`],
])("%s reprova %s com %s", async (regra, arquivo, codigo) => {
  const { ok, saida } = await conferir({ ...base, [arquivo]: codigo });
  expect(ok).toBe(false);
  expect(saida).toContain(regra);
  expect(saida).toContain("Alternativa:");
});
