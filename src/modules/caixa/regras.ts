import type { Database } from "@/platform/banco.types";

export type FormaPagamento = Database["public"]["Enums"]["forma_pagamento"];
export type TipoLancamento = Database["public"]["Enums"]["tipo_lancamento"];

/** Na ordem em que aparecem nas telas. */
export const FORMAS = ["dinheiro", "pix", "cartao_debito", "cartao_credito", "link_pagamento"] as const satisfies readonly FormaPagamento[];
