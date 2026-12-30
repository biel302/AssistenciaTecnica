import { atender } from "./atender.ts";

declare const Deno: {
  env: { get(nome: string): string | undefined };
  serve(atender: (pedido: Request) => Promise<Response>): void;
};

function obrigatoria(nome: string): string {
  const valor = Deno.env.get(nome);
  if (!valor) throw new Error(`Falta ${nome}.`);
  return valor;
}

// O Supabase entrega as duas a toda função do projeto.
const ambiente = {
  url: obrigatoria("SUPABASE_URL"),
  chaveDeServico: obrigatoria("SUPABASE_SERVICE_ROLE_KEY"),
  buscar: fetch,
};
Deno.serve((pedido) => atender(pedido, ambiente));
