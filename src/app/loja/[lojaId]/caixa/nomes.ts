import type { FormaPagamento, TipoLancamento } from "@/modules/caixa/regras";

export const NOMES_DAS_FORMAS: Record<FormaPagamento, string> = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  cartao_debito: "Cartão de débito",
  cartao_credito: "Cartão de crédito",
  link_pagamento: "Link de pagamento",
};

export const TIPOS_DE_LANCAMENTO: Record<TipoLancamento, string> = {
  abertura: "Abertura",
  entrada: "Entrada",
  saida: "Saída",
  estorno: "Estorno",
};

export const VALOR_INVALIDO = "Use um valor como 120,00.";
