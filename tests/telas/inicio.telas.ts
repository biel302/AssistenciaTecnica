import { expect, test } from "@playwright/test";
import { preencherEntrada } from "./ajuda";

test("início: cada pendência leva à lista do que ela contou", async ({ page }) => {
  await preencherEntrada(page);
  const pendencias = page.getByRole("region", { name: "Precisa de atenção" }).getByRole("link");
  await expect(pendencias.first()).toBeVisible();
  const inicio = page.url();
  // As que os outros testes, rodando ao mesmo tempo, não criam nem resolvem.
  for (const [texto, filtro] of [["prazo vencido", "Prazo vencido"], ["mais de 7 dias", "Demorando"]] as const) {
    const linha = pendencias.filter({ hasText: texto });
    const quantas = Number.parseInt(await linha.locator("strong").innerText(), 10);
    expect(quantas).toBeGreaterThan(0);
    await linha.click();
    await expect(page.getByRole("link", { name: `${filtro} ${quantas}` })).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("link", { name: /^Abrir OS/ })).toHaveCount(quantas);
    await page.goto(inicio);
  }
});

test("início: procurar uma OS leva ao resultado", async ({ page }) => {
  await preencherEntrada(page);
  await page.getByLabel("Procurar uma OS").fill("11002");
  await page.getByRole("button", { name: "Procurar" }).click();
  await expect(page.getByRole("link", { name: "Abrir OS 11002" })).toBeVisible();
  await expect(page.getByLabel("Buscar")).toHaveValue("11002");
});
