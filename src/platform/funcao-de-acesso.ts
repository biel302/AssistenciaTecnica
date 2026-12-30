import "server-only";
import { configDoBanco } from "./banco-config";

/**
 * Cria conta e troca senha para quem chega por um link. Roda no Supabase
 * (supabase/functions/acesso), o único lugar com a chave de serviço.
 * A recusa vira um erro com o código dela, como as do banco.
 */
export async function chamarFuncaoDeAcesso(
  pedido:
    | { acao: "conferir"; token: string }
    | { acao: "criar_conta"; token: string; email: string; senha: string }
    | { acao: "trocar_senha"; token: string; senha: string },
): Promise<unknown> {
  const { url, chave } = configDoBanco();
  const resposta = await fetch(`${url}/functions/v1/acesso`, {
    method: "POST",
    headers: { apikey: chave, "content-type": "application/json" },
    body: JSON.stringify(pedido),
    cache: "no-store",
  });
  const corpo: unknown = await resposta.json().catch(() => null);
  if (resposta.ok) return corpo;
  const codigo = typeof corpo === "object" && corpo !== null && "codigo" in corpo ? corpo.codigo : null;
  throw new Error(typeof codigo === "string" ? codigo : `funcao_de_acesso ${resposta.status}`);
}
