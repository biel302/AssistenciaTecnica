import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./banco.types";

function obrigatoria(nome: string, valor: string | undefined): string {
  if (!valor) throw new Error(`Falta a variável de ambiente ${nome}. Veja .env.example.`);
  return valor;
}

/**
 * Banco com as permissões do usuário logado: ele só enxerga as próprias lojas.
 * Não existe aqui, de propósito, cliente com a chave de serviço.
 */
export async function bancoDaSessao() {
  const pote = await cookies();
  return createServerClient<Database>(
    obrigatoria("SUPABASE_URL", process.env.SUPABASE_URL),
    obrigatoria("SUPABASE_PUBLISHABLE_KEY", process.env.SUPABASE_PUBLISHABLE_KEY),
    {
      cookies: {
        getAll: () => pote.getAll(),
        setAll: (novos) => {
          for (const { name, value, options } of novos) pote.set(name, value, options);
        },
      },
    },
  );
}
