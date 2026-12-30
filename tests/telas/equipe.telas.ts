import { type Browser, expect, type Page, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { entrar } from "./ajuda";

const SENHA = "senha-de-teste";

/** A chave pública do Supabase local, que o script de dados de exemplo grava. */
function chaveLocal(): string {
  return /^SUPABASE_PUBLISHABLE_KEY=(.+)$/m.exec(readFileSync(".env.local", "utf8"))?.[1] ?? "";
}

async function lerLink(page: Page): Promise<string> {
  return page.getByRole("group", { name: "Link criado" }).getByRole("textbox").inputValue();
}

/** Outra pessoa, em outro aparelho. */
async function emOutroAparelho(browser: Browser, endereco: string): Promise<Page> {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await page.goto(endereco);
  return page;
}

async function criarContaPeloConvite(page: Page, nome: string, email: string) {
  await page.getByLabel("Seu nome").fill(nome);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Crie uma senha").fill(SENHA);
}

test("convite: a pessoa cria a conta, trabalha como atendente, troca a senha por link e sai da equipe", async ({ page, browser }, { project }) => {
  test.setTimeout(90_000);
  const nome = `Caio ${project.name}`;
  const email = `caio-${project.name}-${Date.now()}@exemplo.test`;
  await entrar(page);
  await page.getByRole("link", { name: "Ajustes" }).click();
  await page.getByRole("button", { name: "Convidar para a equipe" }).click();
  await page.getByRole("button", { name: "Criar convite" }).click();
  const caio = await emOutroAparelho(browser, await lerLink(page));
  await expect(caio.getByRole("heading", { name: "Entrar na equipe da Loja Centro" })).toBeVisible();
  await criarContaPeloConvite(caio, nome, "ana@exemplo.test");
  await caio.getByRole("button", { name: "Entrar na equipe" }).click();
  await expect(caio.getByRole("alert").filter({ hasText: "já tem uma conta" })).toBeVisible();
  await caio.getByLabel("E-mail").fill(email);
  await caio.getByRole("button", { name: "Entrar na equipe" }).click();
  await expect(caio.getByRole("heading", { name: "Início" })).toBeVisible();

  // Dados da loja são assunto do dono: a loja de exemplo está completa só depois do teste de impressão.
  await expect(caio.getByRole("region", { name: "Precisa de atenção" })).toBeVisible();
  await expect(caio.getByText("Faltam dados da loja")).toHaveCount(0);
  await expect(caio.getByRole("region", { name: "Primeiros passos" })).toHaveCount(0);

  // Atendente: sem estorno, sem equipe, sem dados da loja.
  await caio.getByRole("link", { name: "Caixa", exact: true }).click();
  await expect(caio.getByRole("heading", { name: "Operações deste caixa" })).toBeVisible();
  await expect(caio.getByRole("button", { name: /^Estornar/ })).toHaveCount(0);
  await caio.getByRole("link", { name: "Ajustes" }).click();
  await expect(caio.getByRole("heading", { name: "Minha conta" })).toBeVisible();
  await expect(caio.getByRole("heading", { name: "Equipe" })).toHaveCount(0);

  // De atendente a técnico, e a tela dele muda junto.
  await page.reload();
  await page.getByRole("button", { name: `Opções de ${nome}` }).click();
  await page.getByRole("button", { name: "Mudar o papel" }).click();
  await page.getByRole("radio", { name: /^Técnico/ }).check();
  await page.getByRole("button", { name: "Tornar técnico" }).click();
  await expect(page.getByText(`${nome} agora é técnico.`)).toBeVisible();
  await caio.reload();
  await expect(caio.getByRole("link", { name: "Caixa", exact: true })).toHaveCount(0);

  // O dono vê a pessoa e gera um link de senha para ela.
  await page.reload();
  await page.getByRole("button", { name: `Opções de ${nome}` }).click();
  await page.getByRole("button", { name: "Link para senha nova" }).click();
  await expect(page.getByRole("group", { name: "Link criado" })).toBeVisible();
  const link = await lerLink(page);
  const outro = await emOutroAparelho(browser, link);
  await outro.getByLabel("Senha nova").fill("outra-senha-boa");
  await outro.getByRole("button", { name: "Salvar e entrar" }).click();
  await expect(outro.getByRole("heading", { name: "Início" })).toBeVisible();
  const usado = await emOutroAparelho(browser, link);
  await expect(usado.getByRole("alert").filter({ hasText: "já foi usado" })).toBeVisible();

  // O aparelho antigo não consegue mais renovar a sessão.
  const cookies = (await caio.context().cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name));
  const sessao = JSON.parse(Buffer.from(cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64url").toString()) as { refresh_token: string };
  const renovar = await fetch("http://localhost:54321/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    headers: { apikey: chaveLocal(), "content-type": "application/json" },
    body: JSON.stringify({ refresh_token: sessao.refresh_token }),
  });
  expect(renovar.status).toBe(400);

  await page.reload();
  await page.getByRole("button", { name: `Opções de ${nome}` }).click();
  await page.getByRole("button", { name: "Remover da equipe" }).click();
  await expect(page.getByText(`${nome} perde o acesso à loja agora`)).toBeVisible();
  await page.getByRole("button", { name: "Remover da equipe" }).click();
  await expect(page.getByRole("button", { name: `Opções de ${nome}` })).toHaveCount(0);
  await outro.goto("/");
  await expect(outro.getByRole("heading", { name: "Você ainda não está em uma loja" })).toBeVisible();
});

test("a administração convida uma loja nova, e o dono dela troca a própria senha", async ({ page, browser }, { project }) => {
  test.setTimeout(60_000);
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("operador@exemplo.test");
  await page.getByLabel("Senha").fill(SENHA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Convidar uma loja nova" }).click();
  await expect(page.getByRole("group", { name: "Link criado" })).toBeVisible();
  const davi = await emOutroAparelho(browser, await lerLink(page));
  const email = `davi-${project.name}-${Date.now()}@exemplo.test`;
  await davi.getByLabel("Nome da loja").fill(`Loja de ${project.name}`);
  await criarContaPeloConvite(davi, "Davi", email);
  await davi.getByRole("button", { name: "Criar a loja" }).click();
  // Loja vazia: o começo é guiado, sem alarme de pendência.
  await expect(davi.getByRole("region", { name: "Primeiros passos" }).getByRole("link", { name: /^Fazer/ })).toHaveCount(3);
  await expect(davi.getByRole("region", { name: "Precisa de atenção" })).toHaveCount(0);

  await davi.getByRole("link", { name: "Ajustes" }).click();
  await davi.getByRole("button", { name: "Trocar minha senha" }).click();
  await davi.getByLabel("Senha atual").fill("errada-errada");
  await davi.getByLabel("Senha nova").fill("nova-senha-boa");
  await davi.getByRole("button", { name: "Trocar a senha" }).click();
  await expect(davi.getByRole("alert").filter({ hasText: "não confere" })).toBeVisible();
  await davi.getByLabel("Senha atual").fill(SENHA);
  await davi.getByRole("button", { name: "Trocar a senha" }).click();
  await expect(davi.getByText("Senha trocada.")).toBeVisible();
  // Quem não é da administração não acha a tela dela.
  const resposta = await davi.goto("/administracao");
  expect(resposta?.status()).toBe(404);
});

test("link inventado não abre nada", async ({ page }) => {
  await page.goto("/convite#inventado");
  await expect(page.getByRole("alert").filter({ hasText: "não é válido" })).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
});

test("o foco do teclado nunca cai no topo da página ao recusar, voltar ou cancelar", async ({ page }) => {
  const foco = () => page.evaluate(() => document.activeElement?.tagName ?? "");
  await entrar(page);
  await page.getByRole("link", { name: "Ajustes" }).click();
  await page.getByRole("button", { name: "Editar dados da loja" }).click();
  await page.getByLabel("CNPJ ou CPF").fill("123");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByLabel("CNPJ ou CPF")).toBeFocused();
  await expect(page.getByLabel("CNPJ ou CPF")).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("CNPJ ou CPF")).toHaveCount(0);
  expect(await foco()).not.toBe("BODY");
  await page.getByRole("button", { name: "Trocar minha senha" }).click();
  await expect(page.getByLabel("Senha atual")).toBeFocused();
  await page.getByRole("button", { name: "Voltar" }).click();
  expect(await foco()).not.toBe("BODY");
  // Mudar o papel pede confirmação, e voltar não muda nada.
  await page.getByRole("button", { name: "Opções de Beto" }).click();
  await page.getByRole("button", { name: "Mudar o papel" }).click();
  await expect(page.getByRole("radio", { name: /^Atendente/ })).toBeFocused();
  await expect(page.getByRole("button", { name: "Escolha outro papel" })).toBeDisabled();
  await page.getByRole("radio", { name: /^Dono/ }).check();
  await expect(page.getByRole("button", { name: "Tornar dono" })).toBeEnabled();
  await expect(page.getByText("Beto vai poder estornar")).toBeVisible();
  await page.getByRole("button", { name: "Voltar" }).click();
  expect(await foco()).not.toBe("BODY");
  await page.getByRole("button", { name: "Convidar para a equipe" }).click();
  await expect(page.getByRole("radio", { name: /^Atendente/ })).toBeFocused();
  await page.getByRole("button", { name: "Voltar" }).click();
  expect(await foco()).not.toBe("BODY");
  await page.getByRole("button", { name: "Convidar para a equipe" }).click();
  await page.getByRole("button", { name: "Criar convite" }).click();
  await page.getByRole("button", { name: "Já enviei" }).click();
  await page.getByRole("button", { name: /^Cancelar convite/ }).first().click();
  await expect.poll(foco).not.toBe("BODY");
});

test("sem internet, a entrada avisa em português e guarda o que foi digitado", async ({ page, context }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("ana@exemplo.test");
  await page.getByLabel("Senha").fill(SENHA);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Sem resposta do servidor" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue("ana@exemplo.test");
});
