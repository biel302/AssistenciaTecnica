import { expect, test } from "@playwright/test";
import pg from "pg";
import { entrar } from "./ajuda";

test("nenhuma tela quebra, de 320 a 1360 px, com uma ou duas lojas", async ({ page }) => {
  const banco = new pg.Client("postgresql://postgres:postgres@127.0.0.1:54322/postgres");
  await banco.connect();
  const larguras = [320, 390, 600, 680, 821, 940, 1024, 1161, 1200, 1360];
  async function conferir() {
    for (const width of larguras) {
      await page.setViewportSize({ width, height: 800 });
      const { sobra, topo, partidos } = await page.evaluate(() => ({
        sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        topo: innerWidth <= 820 ? (document.querySelector(".trilho")?.clientHeight ?? 0) : 0,
        // Número, telefone e situação lidos em uma linha só.
        partidos: [...document.querySelectorAll<HTMLElement>(".lista tbody th a, .lista .telefone, .lista .situacao, .itens .valor, .movimento .valor, .pessoas .telefone")]
          // O texto, e não a célula: ela tem a altura da linha inteira da tabela.
          .filter((e) => {
            const texto = document.createRange();
            texto.selectNodeContents(e);
            return texto.getBoundingClientRect().height > 48 || e.scrollWidth > e.clientWidth + 1;
          })
          .filter((e) => getComputedStyle(e).display !== "inline")
          .map((e) => e.textContent),
      }));
      expect({ width, sobra, topoAlto: topo > 60, partidos }).toEqual({ width, sobra: 0, topoAlto: false, partidos: [] });
    }
  }
  await entrar(page);
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByText("O que significa cada situação").click();
  await conferir();
  const lista = page.url();
  const os = await page.getByRole("link", { name: /^Abrir OS/ }).first().getAttribute("href");
  await page.goto(`${lista}/nova`);
  await conferir();
  await page.goto(os ?? "");
  await conferir();
  await page.goto(`${os ?? ""}/imprimir/checklist-de-saida`);
  await expect(page.getByRole("article")).toBeVisible();
  await conferir();
  await page.goto(lista.replace(/\/os$/, "/caixa"));
  await page.getByRole("button", { name: "Fechar caixa" }).click();
  await conferir();
  await page.getByRole("link", { name: /^Caixa de/ }).first().click();
  await expect(page.getByRole("heading", { name: "Conferência" })).toBeVisible();
  await conferir();
  await page.goto(lista.replace(/\/os$/, "/clientes"));
  await conferir();
  await page.getByRole("list").getByRole("link").first().click();
  await page.getByRole("button", { name: "Corrigir cadastro" }).click();
  await conferir();
  await page.goto(lista.replace(/\/os$/, "/ajustes"));
  await page.getByRole("button", { name: "Convidar para a equipe" }).click();
  await page.getByRole("button", { name: "Opções de Beto" }).click();
  await conferir();
  await page.goto(lista.replace(/\/os$/, ""));
  await expect(page.getByRole("region", { name: "Precisa de atenção" })).toBeVisible();
  await conferir();
  const { rows } = await banco.query<{ id: string }>("insert into public.lojas (nome) values ('Loja do Shopping') returning id");
  try {
    await banco.query("insert into public.membros (loja_id, usuario_id, nome, papel) select $1, usuario_id, nome, papel from public.membros where papel = 'dono' and nome = 'Ana' limit 1", [rows[0]?.id]);
    await page.goto(lista);
    await page.setViewportSize({ width: 1360, height: 800 });
    await expect(page.getByRole("link", { name: "Trocar de loja" })).toBeVisible();
    await conferir();
  } finally {
    // Membro não se apaga: só aqui, em dados de teste, a trava é desligada.
    await banco.query("set session_replication_role = replica");
    await banco.query("delete from public.membros where loja_id = $1", [rows[0]?.id]);
    await banco.query("delete from public.lojas where id = $1", [rows[0]?.id]);
    await banco.end();
  }
});
