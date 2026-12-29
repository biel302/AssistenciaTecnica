import { bancoDaSessao } from "@/platform/banco";

export interface DadosDaLoja {
  nome: string;
  /** Só letras e dígitos. */
  documento: string | null;
  /** Só dígitos. */
  telefone: string | null;
  endereco: string | null;
}

export async function lerLoja(lojaId: string): Promise<DadosDaLoja> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("lojas")
    .select("nome, documento:cpf_cnpj, telefone, endereco")
    .eq("id", lojaId)
    .single()
    .throwOnError();
  return data;
}

export async function salvarLoja(lojaId: string, dados: DadosDaLoja): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .from("lojas")
    .update({ nome: dados.nome, cpf_cnpj: dados.documento, telefone: dados.telefone, endereco: dados.endereco })
    .eq("id", lojaId)
    // Loja de outra pessoa não dá erro, só não muda nada: exigir a linha vira a recusa.
    .select("id")
    .single()
    .throwOnError();
}
