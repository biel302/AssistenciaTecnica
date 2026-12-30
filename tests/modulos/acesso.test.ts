import { describe, expect, it, vi } from "vitest";
import { atender } from "../../supabase/functions/acesso/atender.ts";

/** Responde pelo Supabase e anota o que a função pediu a ele, na ordem. */
function criar(respostas: Record<string, [number, unknown]>) {
  const pedidos: { caminho: string; dados: unknown }[] = [];
  const buscar = vi.fn((endereco: string, opcoes: { body: string }) => {
    const caminho = endereco.replace("https://banco.test/", "");
    pedidos.push({ caminho, dados: JSON.parse(opcoes.body) });
    const [status, corpo] = respostas[caminho] ?? [500, { message: `inesperado: ${caminho}` }];
    return Promise.resolve(new Response(JSON.stringify(corpo), { status }));
  });
  const pedir = async (dados: unknown, metodo = "POST") => {
    const resposta = await atender(
      new Request("https://funcao.test", { method: metodo, ...(metodo === "POST" && { body: JSON.stringify(dados) }) }),
      { url: "https://banco.test", chaveDeServico: "chave", buscar: buscar as unknown as typeof fetch },
    );
    return { status: resposta.status, corpo: (await resposta.json()) as unknown };
  };
  return { pedidos, pedir };
}

const CONTA = { acao: "criar_conta", token: "t", email: "caio@exemplo.test", senha: "12345678" };

describe("função de acesso", () => {
  it("cria a conta só depois de o banco aceitar o link", async () => {
    const { pedidos, pedir } = criar({ "rest/v1/rpc/reservar_conta": [200, null], "auth/v1/admin/users": [200, { id: "u" }] });
    expect(await pedir(CONTA)).toEqual({ status: 200, corpo: {} });
    expect(pedidos.map((p) => p.caminho)).toEqual(["rest/v1/rpc/reservar_conta", "auth/v1/admin/users"]);
  });

  it("não cria conta nem troca senha quando o banco recusa o link", async () => {
    const recusa: [number, unknown] = [400, { message: "link_invalido" }];
    const { pedidos, pedir } = criar({ "rest/v1/rpc/reservar_conta": recusa, "rest/v1/rpc/consumir_link_de_senha": recusa });
    expect(await pedir(CONTA)).toEqual({ status: 400, corpo: { codigo: "link_invalido" } });
    expect(await pedir({ ...CONTA, acao: "trocar_senha" })).toEqual({ status: 400, corpo: { codigo: "link_invalido" } });
    expect(pedidos.some((p) => p.caminho.startsWith("auth/"))).toBe(false);
  });

  it("troca a senha do usuário que o link diz, e não do que o pedido diz", async () => {
    const { pedidos, pedir } = criar({
      "rest/v1/rpc/consumir_link_de_senha": [200, "id-do-link"],
      "auth/v1/admin/users/id-do-link": [200, { email: "beto@exemplo.test" }],
    });
    expect(await pedir({ ...CONTA, acao: "trocar_senha", usuario: "outro" })).toEqual({ status: 200, corpo: { email: "beto@exemplo.test" } });
    expect(pedidos.at(-1)).toEqual({ caminho: "auth/v1/admin/users/id-do-link", dados: { password: "12345678" } });
  });

  it.each([
    ["senha_curta", { senha: "1234567" }],
    ["senha_longa", { senha: "ã".repeat(37) }],
    ["email_invalido", { email: "caio" }],
  ])("recusa %s sem gastar o link", async (codigo, mudanca) => {
    const { pedidos, pedir } = criar({});
    expect(await pedir({ ...CONTA, ...mudanca })).toEqual({ status: 400, corpo: { codigo } });
    expect(pedidos).toEqual([]);
  });

  it("avisa que o e-mail já tem conta", async () => {
    const { pedir } = criar({ "rest/v1/rpc/reservar_conta": [200, null], "auth/v1/admin/users": [422, { error_code: "email_exists" }] });
    expect(await pedir(CONTA)).toEqual({ status: 400, corpo: { codigo: "email_ja_cadastrado" } });
  });

  it("não conta detalhes de um defeito a quem pediu, nem registra a senha", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { pedir } = criar({ "rest/v1/rpc/reservar_conta": [500, { message: "relation privado.links" }] });
    expect(await pedir(CONTA)).toEqual({ status: 500, corpo: { codigo: "desconhecido" } });
    expect(JSON.stringify(registro.mock.calls)).not.toContain(CONTA.senha);
    registro.mockRestore();
  });

  it("recusa outro método, pedido vazio e ação desconhecida", async () => {
    const { pedir } = criar({});
    expect((await pedir(null, "GET")).status).toBe(405);
    expect((await pedir(null)).corpo).toEqual({ codigo: "acao_desconhecida" });
  });
});
