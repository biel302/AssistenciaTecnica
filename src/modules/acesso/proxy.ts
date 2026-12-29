import { type NextRequest, NextResponse } from "next/server";
import { renovarSessao } from "@/platform/sessao-no-proxy";

export async function exigirLogin(pedido: NextRequest) {
  const { logado, resposta } = await renovarSessao(pedido);
  const naEntrada = pedido.nextUrl.pathname === "/entrar";
  if (logado === !naEntrada) return resposta;
  // Gravação com a sessão vencida segue adiante: o banco recusa e a tela avisa sem perder
  // o que foi digitado. Nem redireciona nem apaga o cookie vencido: um cookie mudado aqui
  // faz o Next redesenhar a página sem usuário, levando embora o formulário.
  if (!logado && pedido.method === "POST") return NextResponse.next({ request: pedido });
  const destino = NextResponse.redirect(new URL(logado ? "/" : "/entrar", pedido.url));
  for (const cookie of resposta.cookies.getAll()) destino.cookies.set(cookie);
  return destino;
}
