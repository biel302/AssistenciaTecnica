import { expect, test } from "@playwright/test";
import { preencherEntrada } from "./ajuda";

test("técnico: conserta sem ver dinheiro, e o que é do balcão não aparece", async ({ page }) => {
  await preencherEntrada(page, undefined, "teo@exemplo.test");
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Principal" });
  await expect(menu.getByRole("link", { name: "Ordens de serviço" })).toBeVisible();
  for (const nome of ["Caixa", "Clientes"]) await expect(menu.getByRole("link", { name: nome })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Nova OS/ })).toHaveCount(0);
  await expect(page.getByText(/a receber|caixa/i)).toHaveCount(0);
  const base = page.url();
  for (const tela of ["/caixa", "/clientes", "/os/nova", "/os/11002/imprimir/venda"]) {
    expect({ tela, status: (await page.goto(base + tela))?.status() }).toEqual({ tela, status: 404 });
  }
  await expect(page.getByText("o seu papel na loja não dá acesso")).toBeVisible();
  await expect(menu.getByRole("link", { name: "Ordens de serviço" })).toBeVisible();
  await page.goto(`${base}/os`);
  await expect(page.getByRole("link", { name: /^Prontas/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^A receber/ })).toHaveCount(0);

  // Uma pronta: pode reabrir o reparo, mas não entregar.
  // Dos dados de exemplo: as que os outros testes criam mudam de situação enquanto este roda.
  await page.goto(`${base}/os/11057`);
  await expect(page.getByText("O atendimento avisa o cliente e entrega")).toBeVisible();
  await expect(page.getByRole("button", { name: /reparo/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /entreg/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Avisar no WhatsApp" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Peças e serviços" })).toBeVisible();
  for (const titulo of ["Pagamento", "Nota fiscal"]) await expect(page.getByRole("heading", { name: titulo })).toHaveCount(0);
  await expect(page.getByText(/Falta receber/)).toHaveCount(0);
  await page.getByRole("button", { name: "Corrigir dados" }).click();
  await expect(page.getByLabel("IMEI ou número de série")).toBeVisible();
  await expect(page.getByLabel("Nome do cliente")).toHaveCount(0);

  await page.goto(`${base}/ajustes`);
  await expect(page.getByText(/O seu papel na .*: técnico/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Equipe" })).toHaveCount(0);
});

test("gerente: cuida de atendentes e técnicos, e não do dono nem dos dados da loja", async ({ page }) => {
  await preencherEntrada(page, undefined, "gil@exemplo.test");
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Ajustes" }).click();
  await expect(page.getByRole("heading", { name: "Equipe" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dados da loja" })).toHaveCount(0);
  for (const nome of ["Ana", "Gil"]) await expect(page.getByRole("button", { name: `Opções de ${nome}`, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Opções de Beto" }).click();
  await expect(page.getByRole("button", { name: "Remover da equipe" })).toBeFocused();
  await expect(page.getByRole("button", { name: /papel|senha nova/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Convidar para a equipe" }).click();
  await expect(page.getByRole("radio")).toHaveCount(2);
  await page.getByRole("radio", { name: /^Técnico/ }).check();
  await page.getByRole("button", { name: "Criar convite" }).click();
  await expect(page.getByText("Quem usar entra como técnico.")).toBeVisible();
  await expect(page.getByText("Convite para técnico").first()).toBeVisible();
  // Não deixa convite sobrando para os outros testes.
  await page.getByRole("button", { name: /^Cancelar convite/ }).first().click();
  await expect(page.getByRole("group", { name: "Link criado" })).toHaveCount(0);
});
