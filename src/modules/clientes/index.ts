import { padroesDeBusca } from "@/modules/busca";
import { bancoDaSessao } from "@/platform/banco";

export interface ClienteEncontrado {
  id: string;
  nome: string;
  telefone: string | null;
}

export async function buscarClientes(lojaId: string, texto: string): Promise<ClienteEncontrado[]> {
  const padroes = padroesDeBusca(texto);
  if (padroes.length === 0) return [];
  const banco = await bancoDaSessao();
  let consulta = banco
    .from("clientes_busca")
    .select("id, nome, telefone")
    .eq("loja_id", lojaId)
    .order("nome")
    .limit(6)
    .throwOnError();
  for (const padrao of padroes) consulta = consulta.ilike("busca", padrao);
  const { data } = await consulta.throwOnError();
  return data.flatMap((c) =>
    c.id !== null && c.nome !== null ? [{ id: c.id, nome: c.nome, telefone: c.telefone }] : [],
  );
}
