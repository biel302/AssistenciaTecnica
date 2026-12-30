import { expect, test } from "@playwright/test";
import { entrar } from "./ajuda";

test("cliente: achar, corrigir o cadastro e abrir uma OS para ele", async ({ page }, { project }) => {
  // Um cliente de cada projeto: os dois rodam ao mesmo tempo no mesmo banco.
  const celular = project.name === "celular";
  await entrar(page);
  await page.getByRole("link", { name: "Clientes" }).click();
  await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
  await page.getByLabel("Buscar").fill(celular ? "helena 0047" : "paulo 0044");
  await expect(page.getByText("1 cliente para")).toBeVisible();
  await page.getByRole("list").getByRole("link").click();
  await page.getByRole("button", { name: "Corrigir cadastro" }).click();
  await page.getByLabel("CPF ou CNPJ").fill("123.456.789-00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Confira o CPF" })).toBeVisible();
  await page.getByLabel("CPF ou CNPJ").fill(celular ? "529.982.247-25" : "111.444.777-35");
  await page.getByLabel("E-mail").fill("cliente@exemplo.test");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(celular ? "CPF 529.982.247-25" : "CPF 111.444.777-35")).toBeVisible();

  // O cliente já vem escolhido, e continua escolhido se a página recarregar no meio.
  const nome = celular ? "Helena Prado" : "Paulo Teixeira";
  await page.getByRole("link", { name: "Nova OS" }).click();
  await expect(page.getByRole("button", { name: "Trocar" })).toBeVisible();
  await expect(page.getByText(nome)).toBeVisible();
  await page.getByLabel("Marca e modelo").fill("Moto E22");
  await page.reload();
  await expect(page.getByLabel("Marca e modelo")).toHaveValue("Moto E22");
  await page.getByLabel("O que o cliente relatou").fill("Sem som.");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByRole("heading", { name: /Moto E22$/ })).toBeVisible();
  await page.getByRole("link", { name: nome }).click();
  await expect(page.getByRole("link", { name: /Moto E22/ })).toBeVisible();
});

test("a receber: receber parte, dar baixa no resto e anotar a nota", async ({ page }, { project }) => {
  await entrar(page);
  await page.getByRole("link", { name: /^A receber/ }).click();
  await expect(page.getByText("a receber de aparelhos já entregues")).toBeVisible();
  const linha = page.getByRole("link", { name: /^Abrir OS/ }).nth(project.name === "celular" ? 0 : 5);
  const numero = (await linha.innerText()).replace(/\D/g, "");
  await linha.click();
  await page.getByLabel("Valor recebido (R$)").fill("100,00");
  await page.getByRole("button", { name: "Receber", exact: true }).click();
  await expect(page.getByText("Já recebido: R$ 100,00")).toBeVisible();
  await page.getByRole("button", { name: "Não vou receber este valor" }).click();
  await page.getByLabel("Motivo").fill("Desconto combinado");
  await page.getByRole("button", { name: "Dar baixa" }).click();
  await expect(page.getByText("Encerrado: R$ 100,00")).toBeVisible();
  await expect(page.getByText(/^Baixa de R\$\s.*: Desconto combinado/)).toBeVisible();

  // O botão de baixa some da tela: o foco fica no Pagamento, e não no topo da página.
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");

  // O papel do cliente não cobra o que o dono desistiu de receber.
  const os = page.url();
  await page.goto(`${os}/imprimir/venda`);
  await expect(page.getByText("Recebido até agora: R$ 100,00")).toBeVisible();
  await expect(page.getByText("Falta pagar")).toHaveCount(0);
  await page.goto(os);

  await page.getByRole("button", { name: "Anotar nota emitida" }).click();
  await page.getByLabel("Número ou chave da nota").fill("2026-77");
  await page.getByLabel("Link da nota").fill("https://nota.exemplo.test/77");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("link", { name: "2026-77" })).toHaveAttribute("href", "https://nota.exemplo.test/77");

  await page.getByRole("link", { name: "Ordens de serviço" }).last().click();
  await page.getByRole("link", { name: /^A receber/ }).click();
  await expect(page.getByRole("link", { name: `Abrir OS ${numero}` })).toHaveCount(0);
});
