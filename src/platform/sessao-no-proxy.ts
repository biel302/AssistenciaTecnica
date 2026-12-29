import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { configDoBanco } from "./banco-config";

/** Renova a sessão antes da página e diz se há usuário. */
export async function renovarSessao(pedido: NextRequest) {
  let resposta = NextResponse.next({ request: pedido });
  const { url, chave, cookieOptions } = configDoBanco();
  const banco = createServerClient(url, chave, {
    cookieOptions,
    cookies: {
      getAll: () => pedido.cookies.getAll(),
      setAll: (novos, cabecalhos) => {
        for (const { name, value } of novos) pedido.cookies.set(name, value);
        resposta = NextResponse.next({ request: pedido });
        for (const { name, value, options } of novos) resposta.cookies.set(name, value, options);
        for (const [nome, valor] of Object.entries(cabecalhos)) resposta.headers.set(nome, valor);
      },
    },
  });
  const { data } = await banco.auth.getClaims();
  return { logado: Boolean(data?.claims), resposta };
}
