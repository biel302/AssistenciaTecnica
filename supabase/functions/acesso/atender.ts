// Cria conta e troca senha para quem chega por um link. É o único lugar com a chave de serviço,
// que ignora a separação entre lojas: por isso roda no Supabase, e não no servidor das telas.
// O link é conferido no banco (privado.links); sem link válido, nada aqui acontece.

export interface Ambiente {
  url: string;
  chaveDeServico: string;
  buscar: typeof fetch;
}

/** As recusas que não vêm do banco. Cada uma tem texto em src/modules/avisos. */
export const RECUSAS = ["email_ja_cadastrado", "email_invalido", "senha_curta", "senha_longa", "senha_fraca"] as const;
type Recusa = (typeof RECUSAS)[number];

class Recusado extends Error {}
const recusar = (codigo: Recusa) => new Recusado(codigo);

export async function atender(pedido: Request, ambiente: Ambiente): Promise<Response> {
  try {
    if (pedido.method !== "POST") return responder(405, { codigo: "metodo" });
    const dados: unknown = await pedido.json().catch(() => null);
    return responder(200, await executar(dados, ambiente));
  } catch (erro) {
    if (erro instanceof Recusado) return responder(400, { codigo: erro.message });
    // Só a mensagem: o pedido traz token e senha.
    console.error("acesso:", erro instanceof Error ? erro.message : typeof erro);
    return responder(500, { codigo: "desconhecido" });
  }
}

async function executar(dados: unknown, ambiente: Ambiente): Promise<unknown> {
  const token = texto(dados, "token");
  switch (texto(dados, "acao")) {
    case "conferir": {
      const [link] = (await rpc(ambiente, "conferir_link", token)) as unknown[];
      return link;
    }
    case "criar_conta": {
      const email = texto(dados, "email").trim();
      const senha = conferirSenha(texto(dados, "senha"));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw recusar("email_invalido");
      await rpc(ambiente, "reservar_conta", token);
      // O e-mail não é conferido: quem prova que a pessoa é da loja é o link.
      await autenticacao(ambiente, "POST", "admin/users", { email, password: senha, email_confirm: true });
      return {};
    }
    case "trocar_senha": {
      const senha = conferirSenha(texto(dados, "senha"));
      // O link é gasto antes: se a troca falhar, pede-se outro, e nunca vale duas vezes.
      const usuario = await rpc(ambiente, "consumir_link_de_senha", token);
      if (typeof usuario !== "string") throw new Error("consumir_link_de_senha não devolveu o usuário.");
      const conta = await autenticacao(ambiente, "PUT", `admin/users/${usuario}`, { password: senha });
      return { email: texto(conta, "email") };
    }
    default:
      return Promise.reject(new Recusado("acao_desconhecida"));
  }
}

function conferirSenha(senha: string): string {
  if (senha.length < 8) throw recusar("senha_curta");
  // Além disto o bcrypt ignora o resto em silêncio.
  if (new TextEncoder().encode(senha).length > 72) throw recusar("senha_longa");
  return senha;
}

async function rpc(ambiente: Ambiente, nome: string, token: string): Promise<unknown> {
  const { ok, corpo } = await chamar(ambiente, "POST", `rest/v1/rpc/${nome}`, { p_token: token });
  if (ok) return corpo;
  const mensagem = texto(corpo, "message");
  // As recusas do banco são códigos de uma palavra; o resto é defeito.
  if (/^link_\w+$/.test(mensagem)) throw new Recusado(mensagem);
  throw new Error(`${nome}: ${mensagem}`);
}

async function autenticacao(ambiente: Ambiente, metodo: string, caminho: string, dados: object): Promise<unknown> {
  const { ok, corpo } = await chamar(ambiente, metodo, `auth/v1/${caminho}`, dados);
  if (ok) return corpo;
  switch (texto(corpo, "error_code")) {
    case "email_exists":
    case "user_already_exists":
      throw recusar("email_ja_cadastrado");
    // Só se o painel do Supabase exigir mais do que 8 caracteres.
    case "weak_password":
      throw recusar("senha_fraca");
    case "email_address_invalid":
    case "validation_failed":
      throw recusar("email_invalido");
    default:
      throw new Error(`auth: ${texto(corpo, "error_code") || "sem código"}`);
  }
}

async function chamar(ambiente: Ambiente, metodo: string, caminho: string, dados: object) {
  const resposta = await ambiente.buscar(`${ambiente.url}/${caminho}`, {
    method: metodo,
    headers: {
      apikey: ambiente.chaveDeServico,
      authorization: `Bearer ${ambiente.chaveDeServico}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(dados),
  });
  const corpo: unknown = await resposta.json().catch(() => null);
  return { ok: resposta.ok, corpo };
}

function texto(dados: unknown, campo: string): string {
  if (typeof dados !== "object" || dados === null) return "";
  const valor = (dados as Record<string, unknown>)[campo];
  return typeof valor === "string" ? valor : "";
}

function responder(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo ?? null), { status, headers: { "content-type": "application/json" } });
}
