import { expect, type Page, test } from "@playwright/test";
import { entrar, preencherEntrada, vencerSessao } from "./ajuda";

async function abrirOs(page: Page, modelo: string) {
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Teste de Tela");
  await page.getByLabel("Marca e modelo").fill(modelo);
  await page.getByLabel("O que o cliente relatou").fill("Não liga.");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(`^OS \\d+: ${modelo}$`) })).toBeVisible();
}

test("senha errada avisa e mantém o e-mail", async ({ page }) => {
  await preencherEntrada(page, "errada");
  await expect(page.getByText("E-mail ou senha não conferem.")).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue("ana@exemplo.test");
});

test("da abertura à entrega", async ({ page, isMobile }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  await entrar(page);
  await expect(page.getByRole("heading", { name: "Ordens de serviço" })).toBeVisible();
  await page.getByRole("link", { name: "Nova OS" }).click();

  // Faltou o cliente: avisa e leva até o campo.
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByText("Informe o nome do cliente.")).toBeVisible();
  await expect(page.getByLabel("Cliente", { exact: true })).toBeFocused();

  const nome = `Zuleide ${isMobile ? "Celular" : "Computador"} ${Date.now()}`;
  await page.getByLabel("Cliente", { exact: true }).fill(nome);
  await page.getByLabel("Telefone com DDD").fill("(81) 90555-0199");
  await page.getByRole("button", { name: "Notebook" }).click();
  await page.getByLabel("Marca e modelo").fill("Aspire 5");
  await page.getByLabel("O que o cliente relatou").fill("Desliga sozinho.");
  await page.getByLabel("Acessórios deixados").fill("Carregador.");
  await page.getByRole("group", { name: "Bateria" }).getByRole("button", { name: "Defeito" }).click();
  const foto = await page.screenshot();
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: foto });
  await expect(page.getByAltText("Foto 1 do aparelho")).toBeVisible();
  await page.getByRole("button", { name: "Abrir OS" }).click();

  await expect(page.getByRole("heading", { name: /^OS \d+: Aspire 5$/ })).toBeVisible();
  const imagem = page.getByAltText("Foto 1 do aparelho");
  await expect(imagem).toBeVisible();
  await expect.poll(() => imagem.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Iniciar reparo" }).click();
  await expect(page.getByText("Travado: é o estado do aparelho")).toBeVisible();

  await page.getByRole("textbox", { name: "Descrição" }).fill("Bateria");
  await page.getByLabel("Valor (R$)").fill("310.5");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByLabel("Valor (R$)")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Valor (R$)")).toBeFocused();
  await page.getByLabel("Valor (R$)").fill("1.310,50");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByRole("row", { name: "Total R$ 1.310,50" })).toBeVisible();

  await page.getByRole("button", { name: "Marcar como pronta" }).click();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await expect(page.getByText(/Falta receber R\$\s1\.310,50.*Devolva também: Carregador\. O checklist de saída está sem nenhum teste/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Entregar ao cliente" })).toBeFocused();
  await page.getByRole("button", { name: "Saída" }).click();
  await page.getByRole("group", { name: "Bateria" }).getByRole("button", { name: "Funciona" }).click();
  await expect(page.getByText("1 de 14 testados")).toBeVisible();
  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await page.getByRole("button", { name: "Confirmar: Entregar ao cliente" }).click();
  await expect(page.getByText("restam 90 dias").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Adicionar" })).toHaveCount(0);

  // Já saiu da loja, mas a busca acha, mesmo sem acento e maiúscula.
  await page.getByRole("link", { name: "Ordens de serviço" }).last().click();
  await page.getByLabel("Buscar").fill(nome.toLowerCase());
  await expect(page.getByRole("row", { name: new RegExp(nome) })).toHaveCount(1);
  expect(erros).toEqual([]);
});

test("cancelar exige motivo, e o cliente cadastrado é reaproveitado", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("cintia");
  await page.getByRole("button", { name: /Cíntia Rocha/ }).first().click();
  await expect(page.getByRole("button", { name: "Trocar" })).toBeVisible();
  await page.getByLabel("Marca e modelo").fill("iPhone 12");
  await page.getByLabel("O que o cliente relatou").fill("Sem som.");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await page.getByRole("button", { name: "Cancelar OS" }).click();
  const confirmar = page.getByRole("button", { name: "Confirmar: Cancelar OS" });
  await expect(confirmar).toBeDisabled();
  await page.getByLabel(/Por quê/).fill("Desistiu.");
  await confirmar.click();
  await expect(page.getByRole("listitem").filter({ hasText: "Desistiu." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cliente retirou o aparelho" })).toBeVisible();
});

test("voltar no meio da Nova OS não perde o que foi digitado", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Marca e modelo").fill("Moto G84");
  await page.getByRole("group", { name: "Face ID" }).getByRole("button", { name: "Defeito" }).click();
  await page.getByRole("button", { name: "Notebook" }).click();
  await page.goBack();
  await expect(page.getByRole("table")).toBeVisible();
  await page.goForward();
  await expect(page.getByLabel("Marca e modelo")).toHaveValue("Moto G84");
  await page.getByRole("button", { name: "Celular" }).click();
  await expect(page.getByText("1 de 26 testados")).toBeVisible();
  await page.getByRole("button", { name: "Começar do zero" }).click();
  await expect(page.getByLabel("Marca e modelo")).toHaveValue("");
});

test("telefone errado aponta o campo, e telefone cadastrado sugere o cliente", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Alguém");
  await page.getByLabel("Marca e modelo").fill("X");
  await page.getByLabel("O que o cliente relatou").fill("Y");
  const telefone = page.getByLabel("Telefone com DDD");
  await telefone.fill("(81) 990555-01422");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(telefone).toBeFocused();
  await expect(telefone).toHaveAttribute("aria-invalid", "true");
  await telefone.fill("(81) 90555-0013");
  await expect(page.getByRole("button", { name: /Cíntia Rocha/ })).toBeVisible();
  await page.context().setOffline(true);
  await telefone.fill("(81) 90555-0014");
  await expect(page.getByText("Não foi possível procurar no cadastro")).toBeVisible();
});

test("duas pessoas na mesma OS: a recusa explica, e as correções se somam", async ({ page, context }) => {
  await entrar(page);
  await abrirOs(page, "Duas abas");
  const outra = await context.newPage();
  await outra.goto(page.url());
  for (const aba of [page, outra]) await aba.getByRole("button", { name: "Corrigir dados" }).click();
  await page.getByLabel("Marca e modelo").fill("Aparelho corrigido");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("heading", { name: /Aparelho corrigido/ })).toBeVisible();
  await outra.getByLabel("Relato do cliente").fill("Relato corrigido");
  await outra.getByRole("button", { name: "Salvar" }).click();
  await expect(outra.getByText("De “Não liga.” para “Relato corrigido”")).toBeVisible();
  await expect(outra.getByRole("heading", { name: /Aparelho corrigido/ })).toBeVisible();

  await page.getByRole("button", { name: "Cancelar OS" }).click();
  await page.getByLabel(/Por quê/).fill("Desistiu.");
  await page.getByRole("button", { name: "Confirmar: Cancelar OS" }).click();
  await expect(page.getByRole("button", { name: "Cliente retirou o aparelho" })).toBeVisible();
  await outra.getByRole("button", { name: "Sem solução" }).click();
  await outra.getByLabel(/Por quê/).fill("Placa queimada.");
  await outra.getByRole("button", { name: "Confirmar: Sem solução" }).click();
  await expect(outra.getByText("A situação desta OS mudou")).toBeVisible();
});

test("sessão vencida avisa e não perde o que foi digitado", async ({ page, context }) => {
  await entrar(page);
  await abrirOs(page, "Sessão");
  await page.getByRole("textbox", { name: "Descrição" }).fill("Bateria");
  await page.getByLabel("Valor (R$)").fill("100");
  await context.clearCookies();
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByText("Sua sessão terminou")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Descrição" })).toHaveValue("Bateria");
});

test("tocar no checklist não baixa as fotos de novo", async ({ page }) => {
  await entrar(page);
  await abrirOs(page, "Fotos");
  const foto = await page.screenshot();
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles([1, 2].map((n) => ({ name: `${n}.png`, mimeType: "image/png", buffer: foto })));
  await expect(page.getByAltText("Foto 2 do aparelho")).toBeVisible();
  await expect(page.getByText(/^Enviando foto/)).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  const baixadas: string[] = [];
  page.on("request", (p) => { if (p.resourceType() === "image") baixadas.push(p.url()); });
  const gravado = page.waitForResponse((r) => r.request().method() === "POST");
  await page.getByRole("group", { name: "Liga" }).getByRole("button", { name: "Funciona" }).click();
  await gravado;
  // Tempo para a tela se atualizar com a resposta: é aí que as fotos seriam baixadas de novo.
  await page.waitForTimeout(1000);
  expect(baixadas).toEqual([]);
  await page.reload();
  await expect(page.getByText("1 de 26 testados")).toBeVisible();
});

test("resposta perdida: repetir não duplica, e o próximo cliente não some na OS anterior", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Primeiro Cliente");
  await page.getByLabel("Marca e modelo").fill("iPhone");
  await page.getByLabel("O que o cliente relatou").fill("Sem som.");
  // O servidor grava, mas a resposta não volta.
  await page.route("**/os/nova", async (rota) => {
    if (rota.request().method() === "POST" && rota.request().postData()?.includes("iPhone")) await rota.fetch();
    await rota.abort();
  });
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByText("a OS não será duplicada")).toBeVisible();
  await page.unroute("**/os/nova");

  await page.getByLabel("Cliente", { exact: true }).fill("Segundo Cliente");
  await page.getByLabel("Marca e modelo").fill("Dell");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByText("A tentativa anterior já tinha sido gravada")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Ver OS \d+$/ })).toBeFocused();
  await page.getByRole("button", { name: "Abrir outra com estes dados" }).click();
  await expect(page.getByRole("heading", { name: /^OS \d+: Dell$/ })).toBeVisible();
  await expect(page.getByText("Segundo Cliente")).toBeVisible();
});

test("fotos continuam enviando em outra tela, e a falha avisa e deixa repetir", async ({ page }) => {
  await entrar(page);
  const foto = await page.screenshot();
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Com Fotos");
  await page.getByLabel("Marca e modelo").fill("Fila");
  await page.getByLabel("O que o cliente relatou").fill("Y");
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles([1, 2, 3].map((n) => ({ name: `${n}.png`, mimeType: "image/png", buffer: foto })));
  await expect(page.getByAltText("Foto 3 do aparelho")).toBeVisible();
  let envios = 0;
  await page.route("**/fotos", async (rota) => {
    envios += 1;
    const vez = envios;
    await new Promise((pronto) => setTimeout(pronto, 400));
    if (vez === 1) await rota.abort();
    else await rota.continue();
  });
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByText(/^Enviando foto 1 de 3 da OS/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /^OS \d+: Fila$/ })).toBeVisible();
  const os = page.url();
  await page.getByRole("link", { name: "Ordens de serviço" }).last().click();
  await expect(page.getByRole("table")).toBeVisible();
  expect(envios, "a lista esperou o envio terminar").toBeLessThan(3);
  await expect(page.getByText(/1 foto não foi enviada \(OS \d+\).*As outras 2 já estão gravadas/)).toBeVisible();
  await page.getByRole("button", { name: "Enviar de novo" }).click();
  await expect(page.getByText(/^Enviando foto/)).toBeVisible();
  await expect(page.getByText(/^Enviando foto/)).toHaveCount(0);
  await page.goto(os);
  await expect(page.getByAltText("Foto 3 do aparelho")).toBeVisible();
  await expect(page.getByAltText("Foto 4 do aparelho")).toHaveCount(0);
});

test("foto com a sessão vencida avisa sem derrubar a tela", async ({ page, context }) => {
  await entrar(page);
  await abrirOs(page, "Foto sem sessão");
  const foto = await page.screenshot();
  await context.clearCookies();
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: foto });
  await expect(page.getByText(/1 foto não foi enviada.*Sua sessão terminou/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /Foto sem sessão/ })).toBeVisible();
});

test("depois de entregar, o foco fica na situação; ao sair, o rascunho some", async ({ page }, { project }) => {
  await entrar(page);
  await abrirOs(page, "Foco");
  await page.getByRole("button", { name: "Cancelar OS" }).click();
  await page.getByLabel(/Por quê/).fill("X");
  await page.getByRole("button", { name: "Confirmar: Cancelar OS" }).click();
  await expect(page.getByRole("button", { name: "Cliente retirou o aparelho" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest(".acoes")))).toBe(true);
  await page.getByRole("link", { name: "Ordens de serviço" }).last().click();
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Marca e modelo").fill("Rascunho");
  // No celular a saída fica em Ajustes.
  if (project.name === "celular") await page.getByRole("link", { name: "Ajustes" }).click();
  await page.getByRole("button", { name: "Sair" }).first().click();
  await expect(page).toHaveURL(/\/entrar$/);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test("o que se digita antes de a página terminar de carregar não se perde", async ({ page }) => {
  await entrar(page);
  await expect(page.getByRole("table")).toBeVisible();
  await page.route("**/_next/static/**/*.js", async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 1000));
    await rota.continue();
  });
  await page.goto(`${page.url()}/nova`, { waitUntil: "commit" });
  const modelo = page.getByLabel("Marca e modelo");
  await modelo.click();
  // Atravessa a carga: começa antes de os scripts chegarem e termina depois.
  await page.keyboard.type("Digitado cedo e sem parar", { delay: 120 });
  await expect(modelo).toBeFocused();
  await expect(modelo).toHaveValue("Digitado cedo e sem parar");
  await expect(page.getByText("Recuperamos")).toHaveCount(0);
  await page.getByRole("button", { name: "Tablet" }).click();
  await expect(page.getByText("0 de 14 testados")).toBeVisible();
  await expect(page.getByLabel("Marca e modelo")).toHaveValue("Digitado cedo e sem parar");
});

test("rede que cai no meio do envio não perde as fotos", async ({ page, context }) => {
  await entrar(page);
  await abrirOs(page, "Queda");
  const foto = await page.screenshot();
  let envios = 0;
  await page.route("**/fotos", async (rota) => {
    envios += 1;
    if (envios !== 2) return rota.continue();
    await context.setOffline(true);
    // O pedido que já estava saindo cai junto: sem isto, às vezes ele ainda passava.
    await rota.abort("internetdisconnected");
  });
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles([1, 2, 3].map((n) => ({ name: `${n}.png`, mimeType: "image/png", buffer: foto })));
  await expect(page.getByText("2 fotos não foram enviadas")).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Enviar de novo" }).click();
  await expect(page.getByAltText("Foto 3 do aparelho")).toBeVisible();
});

test("sessão que venceu de verdade: gravar avisa e nada do que foi digitado some", async ({ page, context }) => {
  await entrar(page);
  await abrirOs(page, "Vencida");
  const os = page.url();
  await page.getByLabel("Descrição").fill("Tela nova");
  await page.getByLabel("Valor (R$)").fill("100");
  await vencerSessao(context);
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByText("Sua sessão terminou")).toBeVisible();
  await expect(page.getByLabel("Descrição")).toHaveValue("Tela nova");

  await entrar(page);
  await expect(page.getByRole("table")).toBeVisible();
  await page.goto(`${os.replace(/\/\d+(\?.*)?$/, "")}/nova`);
  await page.getByLabel("Cliente", { exact: true }).fill("Vencida");
  await page.getByLabel("Marca e modelo").fill("Moto");
  await page.getByLabel("O que o cliente relatou").fill("X");
  const foto = await page.screenshot();
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: foto });
  await expect(page.getByAltText("Foto 1 do aparelho")).toBeVisible();
  await vencerSessao(context);
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByRole("alert").getByText("Sua sessão terminou")).toBeVisible();
  await expect(page.getByLabel("Marca e modelo")).toHaveValue("Moto");
  await expect(page.getByAltText("Foto 1 do aparelho")).toBeVisible();
});

test("o aviso de foto que falhou não cobre o botão de abrir a OS e pode ser descartado", async ({ page }) => {
  await entrar(page);
  await abrirOs(page, "Aviso");
  const foto = await page.screenshot();
  await page.route("**/fotos", (rota) => rota.abort());
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: foto });
  await expect(page.getByText("1 foto não foi enviada")).toBeVisible();
  await page.getByRole("link", { name: "Ordens de serviço" }).last().click();
  await page.getByRole("link", { name: "Nova OS" }).click();
  // O clique do Playwright falha se outro elemento estiver por cima.
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByText("Falta conferir 3 campos.")).toBeVisible();
  await Promise.all([
    page.waitForEvent("dialog").then((d) => d.accept()),
    page.getByRole("button", { name: "Descartar" }).click(),
  ]);
  await expect(page.getByText("1 foto não foi enviada")).toHaveCount(0);
});

test("digitar antes da carga não apaga o rascunho guardado", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Guardado");
  await page.route("**/_next/static/**/*.js", async (rota) => {
    await new Promise((pronto) => setTimeout(pronto, 1000));
    await rota.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await page.getByLabel("Marca e modelo").fill("Cedo");
  await expect(page.getByText("Recuperamos o que você tinha digitado")).toBeVisible();
  await expect(page.getByLabel("Cliente", { exact: true })).toHaveValue("Guardado");
});

test("resposta perdida com fotos: Ver OS oferece mandar as fotos para ela", async ({ page }) => {
  await entrar(page);
  const foto = await page.screenshot();
  await page.getByRole("link", { name: "Nova OS" }).click();
  await page.getByLabel("Cliente", { exact: true }).fill("Foto Perdida");
  await page.getByLabel("Marca e modelo").fill("Positivo");
  await page.getByLabel("O que o cliente relatou").fill("X");
  await page.getByLabel("Tirar ou escolher fotos").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: foto });
  await expect(page.getByAltText("Foto 1 do aparelho")).toBeVisible();
  await page.route("**/os/nova", async (rota) => {
    if (rota.request().method() === "POST" && rota.request().postData()?.includes("Positivo")) await rota.fetch();
    await rota.abort();
  });
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByText("a OS não será duplicada")).toBeVisible();
  await page.unroute("**/os/nova");
  await page.getByLabel("O que o cliente relatou").fill("Relato corrigido");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await Promise.all([
    page.waitForEvent("dialog").then((d) => d.accept()),
    page.getByRole("link", { name: /^Ver OS/ }).click(),
  ]);
  await expect(page.getByRole("heading", { name: /^OS \d+: Positivo$/ })).toBeVisible();
  await expect(page.locator(".fotos").getByAltText("Foto 1 do aparelho")).toBeVisible();
});

test("IMEI, prazo e senha: anota na abertura, mostra só quando pedido e corrige", async ({ page }) => {
  await entrar(page);
  await page.getByRole("link", { name: "Nova OS" }).click();
  const serie = `35${Date.now()}`;
  const dia = (soma: number) => {
    const data = new Date(Date.now() + soma * 86_400_000);
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Recife" }).format(data);
  };
  await page.getByLabel("Cliente", { exact: true }).fill("Dona do Aparelho");
  await page.getByLabel("Marca e modelo").fill("Moto");
  await page.getByLabel("IMEI ou número de série").fill(serie);
  await page.getByLabel("O que o cliente relatou").fill("Tela.");
  await page.getByLabel("Prazo combinado").fill(dia(-1));
  await page.getByLabel("Senha do aparelho").fill("segredo-7");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByText("Este dia já passou.")).toBeVisible();
  await expect(page.getByLabel("Prazo combinado")).toBeFocused();
  await page.getByLabel("Prazo combinado").fill(dia(2));
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain("segredo-7");
  await page.getByRole("button", { name: "Abrir OS" }).click();
  await expect(page.getByRole("heading", { name: /^OS \d+: Moto$/ })).toBeVisible();
  const [, mes, diaDoMes] = dia(2).split("-");
  await expect(page.getByText(`Prazo: ${diaDoMes}/${mes}`)).toBeVisible();

  // A página não traz a senha: ela só chega quando alguém pede.
  await page.reload();
  expect(await page.content()).not.toContain("segredo-7");
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(page.getByText("segredo-7")).toBeVisible();
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await page.getByLabel("Nova senha").fill("outra-8");
  await page.getByRole("button", { name: "Salvar senha" }).click();
  await expect(page.getByText("Senha do aparelho: alterada")).toBeVisible();
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(page.getByText("outra-8")).toBeVisible();

  await page.getByRole("button", { name: "Corrigir dados" }).click();
  await page.getByLabel("Prazo combinado").fill(dia(3));
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Prazo: corrigido")).toBeVisible();

  await page.getByRole("link", { name: "Ordens de serviço" }).last().click();
  await page.getByLabel("Buscar").fill(serie);
  await expect(page.getByRole("row", { name: /Dona do Aparelho/ })).toHaveCount(1);
});
