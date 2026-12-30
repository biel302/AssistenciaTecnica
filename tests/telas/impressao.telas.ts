import { expect, type Page, test } from "@playwright/test";
import { entrar } from "./ajuda";

const folha = (page: Page) => page.getByRole("article");
const papel = (page: Page, nome: string) => page.getByRole("navigation", { name: "Papéis" }).getByRole("link", { name: nome });

async function paginasEmA4(page: Page) {
  const pdf = await page.pdf({ format: "A4", preferCSSPageSize: false });
  return pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length;
}

test("os quatro papéis, da abertura à entrega", async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { document.title = "imprimiu"; }; });
  await entrar(page);
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Cliente do Papel");
  await page.getByLabel("Marca e modelo").fill("Moto G84");
  await page.getByLabel("IMEI ou número de série").fill("350000000000017");
  await page.getByLabel("O que o cliente relatou").fill("Não carrega.");
  await page.getByLabel("Acessórios deixados").fill("Capinha");
  await page.getByLabel("Senha do aparelho").fill("segredo-9");
  await page.getByRole("group", { name: "Conector de carga" }).getByRole("button", { name: "Defeito" }).click();
  await page.getByRole("button", { name: "Abrir OS" }).click();

  await page.getByRole("link", { name: "Imprimir o checklist de entrada" }).click();
  await expect(folha(page)).toContainText("CNPJ 11.222.333/0001-81");
  await expect(folha(page)).toContainText("350000000000017");
  await expect(folha(page)).toContainText("Capinha");
  await expect(folha(page).getByRole("listitem").filter({ hasText: "Conector de carga" })).toContainText("Defeito");
  await expect(folha(page).getByRole("listitem").filter({ hasText: "Wi-Fi" })).toContainText("Não testado");
  expect(await page.content()).not.toContain("segredo-9");
  await page.getByRole("button", { name: "Imprimir", exact: true }).click();
  await expect(page).toHaveTitle("imprimiu");

  // No papel sai só a folha, e o celular, que tem mais itens, cabe em uma página.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Imprimir", exact: true })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Principal" })).toBeHidden();
  await expect(folha(page)).toBeVisible();
  expect(await paginasEmA4(page)).toBe(1);
  await page.emulateMedia({ media: null });

  // Antes da hora, garantia e venda explicam por que não saem.
  await papel(page, "Garantia").click();
  await expect(page.getByText("A garantia começa na entrega.")).toBeVisible();
  await expect(folha(page)).toHaveCount(0);
  await papel(page, "Venda não fiscal").click();
  await expect(page.getByText("só pode ser impressa com a OS pronta ou entregue")).toBeVisible();

  await page.getByRole("link", { name: /^OS \d+$/ }).click();
  await page.getByRole("button", { name: "Iniciar reparo" }).click();
  await page.getByRole("textbox", { name: "Descrição" }).fill("Troca do conector");
  await page.getByLabel("Valor (R$)").fill("120,50");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByRole("row", { name: "Total R$ 120,50" })).toBeVisible();
  // Sinal: recebe uma parte agora e o resto depois da entrega.
  await page.getByLabel("Valor recebido (R$)").fill("200");
  await page.getByRole("button", { name: "Receber", exact: true }).click();
  await expect(page.getByText("O valor é maior do que falta receber desta OS.")).toBeVisible();
  await page.getByLabel("Valor recebido (R$)").fill("20,50");
  await page.getByRole("button", { name: "Receber", exact: true }).click();
  await expect(page.getByText(/^Falta receber R\$\s100,00/)).toBeVisible();
  await expect(page.getByLabel("Valor recebido (R$)")).toHaveValue("100,00");
  await page.getByRole("button", { name: "Marcar como pronta" }).click();
  await page.getByRole("button", { name: "Saída" }).click();
  await page.getByRole("group", { name: "Conector de carga" }).getByRole("button", { name: "Funciona" }).click();
  await expect(page.getByText("1 de 26 testados")).toBeVisible();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("button", { name: "Confirmar: Entregar ao cliente" }).click();
  await expect(page.getByText("restam 90 dias").first()).toBeVisible();

  await page.getByRole("link", { name: "Imprimir", exact: true }).click();
  const ate = new Date(Date.now() + 90 * 86_400_000).toLocaleDateString("pt-BR", { timeZone: "America/Recife" });
  await expect(folha(page)).toContainText(`até ${ate}`);
  await expect(folha(page)).toContainText("Troca do conector");
  await papel(page, "Venda não fiscal").click();
  await expect(folha(page)).toContainText("não é nota fiscal");
  await expect(folha(page)).toContainText(/Recebido até agora: R\$\s20,50. Falta pagar: R\$\s100,00/);
  await expect(folha(page).getByRole("row", { name: "Total R$ 120,50" })).toBeVisible();
  await papel(page, "Checklist de saída").click();
  await expect(folha(page).getByRole("listitem").filter({ hasText: "Conector de carga" })).toContainText("Defeito → Funciona");
  expect(await paginasEmA4(page)).toBe(1);

  await page.getByRole("link", { name: /^OS \d+$/ }).click();
  await page.getByLabel("Forma").selectOption("Dinheiro");
  await page.getByRole("button", { name: "Receber", exact: true }).click();
  await expect(page.getByText(/^Pago: R\$\s120,50/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Receber", exact: true })).toHaveCount(0);

  // O recebimento aparece no caixa, ligado à OS.
  const os = page.url();
  await page.getByRole("link", { name: "Caixa", exact: true }).click();
  await page.getByRole("link", { name: `Recebimento da OS ${os.split("/").at(-1) ?? ""}` }).first().click();
  await expect(page).toHaveURL(os);
});

test("dados da loja: recusa CNPJ errado e muda o papel ao salvar", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: /^Abrir OS/ }).first().click();
  await page.getByRole("link", { name: "Imprimir", exact: true }).click();
  await papel(page, "Checklist de entrada").click();
  await page.getByRole("button", { name: "Editar dados da loja" }).click();
  await page.getByLabel("CNPJ ou CPF").fill("11.222.333/0001-82");
  await page.getByLabel("Endereço").fill("Rua Nova, 7");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Confira o CPF ou CNPJ" })).toBeVisible();
  await expect(page.getByLabel("CNPJ ou CPF")).toBeFocused();
  await page.getByLabel("CNPJ ou CPF").fill("11.222.333/0001-81");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(folha(page)).toContainText("Rua Nova, 7");
  await page.reload();
  await expect(folha(page)).toContainText("Rua Nova, 7");
});
