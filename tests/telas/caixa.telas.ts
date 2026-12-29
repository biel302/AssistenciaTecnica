import { expect, type Page, test } from "@playwright/test";
import { entrar } from "./ajuda";

const saldo = (page: Page) => page.getByRole("region", { name: "Saldo" });
const FORMAS = ["Dinheiro", "Pix", "Cartão de débito", "Cartão de crédito", "Link de pagamento"];

async function fechar(page: Page, dinheiro: string) {
  await page.getByRole("button", { name: "Fechar caixa" }).click();
  for (const forma of FORMAS) await page.getByLabel(`${forma} (R$)`).fill(forma === "Dinheiro" ? dinheiro : "0");
  await page.getByRole("button", { name: "Confirmar fechamento" }).click();
  await expect(page.getByRole("heading", { name: "Conferência" })).toBeVisible();
}

async function lancar(page: Page, tipo: "entrada" | "saída", motivo: string, valor: string) {
  await page.getByRole("button", { name: tipo === "entrada" ? "Entrada" : "Saída", exact: true }).click();
  await page.getByLabel("Motivo").fill(motivo);
  await page.getByLabel("Valor (R$)").fill(valor);
  await page.getByRole("button", { name: `Lançar ${tipo}` }).click();
  await expect(page.getByRole("listitem").filter({ hasText: motivo })).toBeVisible();
}

test("um dia de caixa: fecha, abre, lança, estorna e confere", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Caixa", exact: true }).click();
  await fechar(page, "0");

  // Com o caixa fechado, a OS manda abrir em vez de receber.
  await page.getByRole("link", { name: "Ordens de serviço" }).first().click();
  await page.getByLabel("Buscar").fill("Otávio Lins");
  await page.getByRole("row", { name: /Otávio Lins/ }).getByRole("link", { name: /^Abrir OS/ }).first().click();
  await page.getByRole("link", { name: "Abrir o caixa para receber" }).click();
  await expect(page.getByText(/No último fechamento foram contados R\$\s0,00/)).toBeVisible();
  await page.getByLabel("Dinheiro na gaveta agora (R$)").fill("100");
  await page.getByRole("button", { name: "Abrir caixa" }).click();
  await expect(saldo(page)).toContainText(/Dinheiro na gavetaR\$\s100,00/);

  await page.getByRole("button", { name: "Lançar saída" }).click();
  await expect(page.getByLabel("Motivo")).toBeFocused();
  await lancar(page, "saída", "Café da manhã", "20,50");
  await expect(saldo(page)).toContainText(/Dinheiro na gavetaR\$\s79,50/);
  await lancar(page, "entrada", "Venda de capinha", "30");
  await expect(saldo(page)).toContainText(/Dinheiro na gavetaR\$\s109,50/);

  await page.getByRole("button", { name: /^Estornar Café da manhã/ }).click();
  await page.getByLabel("Por que está estornando?").fill("Valor errado");
  await page.getByRole("button", { name: "Confirmar estorno" }).click();
  await expect(saldo(page)).toContainText(/Dinheiro na gavetaR\$\s130,00/);
  await expect(page.getByRole("listitem").filter({ hasText: "Café da manhã" })).toContainText("Estornado");

  await page.getByRole("button", { name: "Fechar caixa" }).click();
  await page.getByRole("button", { name: "Confirmar fechamento" }).click();
  await expect(page.getByLabel("Dinheiro (R$)")).toBeFocused();
  await page.getByLabel("Dinheiro (R$)").fill("125");
  await expect(page.getByText(/Pelo sistema: R\$\s130,00. Faltam R\$\s5,00/)).toBeVisible();
  await page.getByRole("button", { name: "Confirmar fechamento" }).click();
  await expect(page.getByRole("row", { name: /^Dinheiro/ })).toContainText(/Faltam R\$\s5,00.*R\$\s130,00R\$\s125,00/);
  await expect(page.getByRole("button", { name: /^Estornar/ })).toHaveCount(0);

  // Deixa aberto para os outros testes.
  await page.getByRole("link", { name: "Caixa", exact: true }).first().click();
  await page.getByLabel("Dinheiro na gaveta agora (R$)").fill("125,00");
  await page.getByRole("button", { name: "Abrir caixa" }).click();
  await expect(saldo(page)).toBeVisible();
});

test("sem resposta do servidor, tentar de novo não lança duas vezes", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Caixa", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lançar no caixa" })).toBeVisible();
  const motivo = `Rede ruim ${Date.now()}`;
  let perdidas = 0;
  // O servidor grava, mas a resposta não chega.
  await page.route("**/caixa", async (rota) => {
    if (rota.request().method() !== "POST" || perdidas > 0) return rota.continue();
    perdidas += 1;
    await rota.fetch();
    return rota.abort();
  });
  await page.getByLabel("Motivo").fill(motivo);
  await page.getByLabel("Valor (R$)").fill("1");
  await page.getByRole("button", { name: "Lançar saída" }).click();
  await expect(page.getByText(/Sem resposta do servidor/)).toBeVisible();
  await page.getByRole("button", { name: "Lançar saída" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: motivo })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: motivo })).toHaveCount(1);
  expect(perdidas).toBe(1);
});

test("falta no dinheiro e sobra no Pix não aparecem como caixa conferido", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Caixa", exact: true }).click();
  await fechar(page, "0");
  await page.getByRole("link", { name: "Caixa", exact: true }).first().click();
  await page.getByLabel("Dinheiro na gaveta agora (R$)").fill("50");
  await page.getByRole("button", { name: "Abrir caixa" }).click();
  await page.getByRole("button", { name: "Fechar caixa" }).click();
  await page.getByLabel("Dinheiro (R$)").fill("45");
  await page.getByLabel("Pix (R$)").fill("5");
  await page.getByRole("button", { name: "Confirmar fechamento" }).click();
  await expect(page.getByText("Formas trocadas.")).toBeVisible();
  // Deixa aberto para os outros testes.
  await page.getByRole("link", { name: "Caixa", exact: true }).first().click();
  await expect(page.getByRole("listitem").filter({ hasText: "Formas trocadas" }).first()).toBeVisible();
  await page.getByLabel("Dinheiro na gaveta agora (R$)").fill("50");
  await page.getByRole("button", { name: "Abrir caixa" }).click();
  await expect(saldo(page)).toBeVisible();
});
