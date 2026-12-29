import { ESLint } from "eslint";
import { expect, test } from "vitest";

// Cada proteção do lint precisa reprovar o padrão ruim e aceitar o correto.
const eslint = new ESLint();

async function mensagens(codigo: string, filePath = "src/app/page.tsx") {
  const [resultado] = await eslint.lintText(codigo, { filePath });
  return (resultado?.messages ?? []).map((m) => `${m.ruleId ?? "parser"}: ${m.message}`).join("\n");
}

const banco = `
type Consulta = PromiseLike<{ error: unknown }> & { throwOnError(): Consulta };
declare const banco: { rpc(nome: string): Consulta };
`;

test("reprova erro do banco ignorado e diz o que fazer", async () => {
  const ruim = await mensagens(`${banco} export async function f() { await banco.rpc("x"); }`);
  expect(ruim).toContain("no-restricted-syntax");
  expect(ruim).toContain(".throwOnError()");
});

test.each([
  `export const f = () => banco.rpc("x");`,
  `export function f() { return banco.rpc("x"); }`,
  `export async function f() { const consulta = banco.rpc("x"); await consulta; }`,
])("reprova erro do banco ignorado fora do await: %s", async (codigo) => {
  expect(await mensagens(banco + codigo)).toContain(".throwOnError()");
});

test("aceita chamada ao banco que lança erro", async () => {
  expect(
    await mensagens(`${banco} export async function f() { await banco.rpc("x").throwOnError(); }`),
  ).toBe("");
});

test("reprova chamada ao banco sem await", async () => {
  expect(
    await mensagens(`${banco} export function f() { banco.rpc("x").throwOnError(); }`),
  ).toContain("no-floating-promises");
});

test("eslint-disable não silencia regra", async () => {
  expect(
    await mensagens(
      `${banco} export function f() { // eslint-disable-next-line
        banco.rpc("x").throwOnError(); }`,
    ),
  ).toContain("no-floating-promises");
});

test("reprova caso esquecido no switch", async () => {
  expect(
    await mensagens(`export function f(s: "a" | "b") { switch (s) { case "a": return 1; default: return 2; } }`),
  ).toContain("switch-exhaustiveness-check");
});

test("reprova any, @ts-expect-error e teste pulado", async () => {
  expect(await mensagens("export const a: any = 1;")).toContain("no-explicit-any");
  expect(await mensagens("// @ts-expect-error motivo\nexport const a = 1;")).toContain("ban-ts-comment");
  expect(await mensagens(`declare const test: { skip(n: string): void }; test.skip("x");`)).toContain(
    "Teste pulado",
  );
});

test.each([`export const v = parseFloat("1.5");`, `export const v = (1.5).toFixed(2);`])(
  "reprova dinheiro em ponto flutuante: %s",
  async (codigo) => {
    expect(await mensagens(codigo)).toContain("escreverReais()");
  },
);
