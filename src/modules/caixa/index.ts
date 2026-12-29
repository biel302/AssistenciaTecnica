import type { Centavos } from "@/modules/dinheiro";
import { bancoDaSessao } from "@/platform/banco";
import type { Database } from "@/platform/banco.types";

export type FormaPagamento = Database["public"]["Enums"]["forma_pagamento"];

export async function abrirCaixa(lojaId: string, fundo: Centavos): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("abrir_caixa", { p_loja_id: lojaId, p_fundo_centavos: fundo })
    .throwOnError();
  return data;
}

/** O valor é sempre positivo: quem define o sinal é o tipo. */
export async function lancarNoCaixa(lancamento: {
  lojaId: string;
  tipo: "entrada" | "saida";
  forma: FormaPagamento;
  valor: Centavos;
  motivo: string;
}): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("lancar_no_caixa", {
      p_loja_id: lancamento.lojaId,
      p_tipo: lancamento.tipo,
      p_forma: lancamento.forma,
      p_valor_centavos: lancamento.valor,
      p_motivo: lancamento.motivo,
    })
    .throwOnError();
  return data;
}

export async function estornarLancamento(estorno: {
  lojaId: string;
  lancamentoId: string;
  motivo: string;
}): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("estornar_lancamento", {
      p_loja_id: estorno.lojaId,
      p_lancamento_id: estorno.lancamentoId,
      p_motivo: estorno.motivo,
    })
    .throwOnError();
  return data;
}

/** Exige a contagem de todas as formas de pagamento, mesmo que seja zero. */
export async function fecharCaixa(
  lojaId: string,
  contado: Record<FormaPagamento, Centavos>,
): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("fechar_caixa", { p_loja_id: lojaId, p_contado: contado })
    .throwOnError();
  return data;
}
