import type { NextRequest } from "next/server";
import { exigirLogin } from "@/modules/acesso/proxy";

export function proxy(pedido: NextRequest) {
  return exigirLogin(pedido);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
