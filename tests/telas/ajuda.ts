import { type BrowserContext, expect, type Page } from "@playwright/test";

export async function preencherEntrada(page: Page, senha = "senha-de-teste", email = "ana@exemplo.test") {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/** Entra e vai para a lista de OS, onde a maioria dos testes começa. */
export async function entrar(page: Page) {
  await preencherEntrada(page);
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible();
  await page.getByRole("link", { name: "Ordens de serviço" }).click();
  await expect(page).toHaveURL(/\/os$/);
}

/** Deixa os cookies como ficam quando o acesso venceu e a renovação foi recusada. */
export async function vencerSessao(context: BrowserContext) {
  const cookies = (await context.cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name));
  cookies.sort((a, b) => a.name.localeCompare(b.name));
  const [primeiro] = cookies;
  if (!primeiro) throw new Error("Não há sessão para vencer.");
  const texto = cookies.map((c) => c.value).join("").replace(/^base64-/, "");
  const sessao = JSON.parse(Buffer.from(texto, "base64url").toString()) as object;
  const vencida = JSON.stringify({ ...sessao, expires_at: 1, expires_in: 0, refresh_token: "vencido" });
  const valor = `base64-${Buffer.from(vencida).toString("base64url")}`;
  await context.clearCookies();
  await context.addCookies(
    (valor.match(/.{1,3000}/g) ?? []).map((parte, i) => ({
      ...primeiro,
      name: `${primeiro.name.replace(/\.\d+$/, "")}.${i}`,
      value: parte,
    })),
  );
}
