import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./banco.types";
import { configDoBanco } from "./banco-config";

/**
 * Banco com as permissões do usuário logado: ele só enxerga as próprias lojas.
 * Não existe aqui, de propósito, cliente com a chave de serviço.
 */
export async function bancoDaSessao() {
  const pote = await cookies();
  const { url, chave, cookieOptions } = configDoBanco();
  return createServerClient<Database>(url, chave, {
    cookieOptions,
    cookies: {
      getAll: () => pote.getAll(),
      setAll: (novos) => {
        try {
          for (const { name, value, options } of novos) pote.set(name, value, options);
        } catch {
          // Durante a renderização o Next não grava cookies. Quem renova a
          // sessão nesse caso é o proxy, que roda antes da página.
        }
      },
    },
  });
}
