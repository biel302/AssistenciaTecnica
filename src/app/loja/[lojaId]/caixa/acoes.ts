"use server";
import { gravar } from "@/app/_ui/gravar";
import type { Resultado } from "@/modules/avisos";
import { abrirCaixa, estornarLancamento, fecharCaixa, lancarNoCaixa, receberOs } from "@/modules/caixa";
import type { FormaPagamento } from "@/modules/caixa/regras";
import { type Centavos, lerReais } from "@/modules/dinheiro";
import { VALOR_INVALIDO } from "./nomes";

// O que chega aqui vem do navegador: acesso, saldo da OS e formato quem confere é o banco.

const recusar = (aviso: string): Resultado => ({ ok: false, codigo: "campo", aviso });

export async function acaoAbrirCaixa(lojaId: string, fundo: string): Promise<Resultado> {
  const valor = lerReais(fundo);
  if (valor === null) return recusar(VALOR_INVALIDO);
  return gravar(() => abrirCaixa(lojaId, valor));
}

export async function acaoLancar(lancamento: {
  id: string;
  lojaId: string;
  tipo: "entrada" | "saida";
  forma: FormaPagamento;
  valor: string;
  motivo: string;
}): Promise<Resultado> {
  const valor = lerReais(lancamento.valor);
  if (!valor) return recusar(VALOR_INVALIDO);
  if (!lancamento.motivo.trim()) return recusar("Informe o motivo.");
  return gravar(() => lancarNoCaixa({ ...lancamento, valor }));
}

export async function acaoReceberOs(recebimento: {
  id: string;
  lojaId: string;
  osId: string;
  forma: FormaPagamento;
  valor: string;
}): Promise<Resultado> {
  const valor = lerReais(recebimento.valor);
  if (!valor) return recusar(VALOR_INVALIDO);
  return gravar(() => receberOs({ ...recebimento, valor }));
}

export async function acaoEstornar(estorno: { lojaId: string; lancamentoId: string; motivo: string }): Promise<Resultado> {
  if (!estorno.motivo.trim()) return recusar("Informe o motivo.");
  return gravar(() => estornarLancamento(estorno));
}

export async function acaoFecharCaixa(lojaId: string, contado: Record<FormaPagamento, string>): Promise<Resultado> {
  const ler = (forma: FormaPagamento) => lerReais(contado[forma]);
  const valores: Record<FormaPagamento, Centavos | null> = {
    dinheiro: ler("dinheiro"),
    pix: ler("pix"),
    cartao_debito: ler("cartao_debito"),
    cartao_credito: ler("cartao_credito"),
    link_pagamento: ler("link_pagamento"),
  };
  if (!completo(valores)) return recusar("Informe o valor contado de todas as formas de pagamento.");
  return gravar(() => fecharCaixa(lojaId, valores));
}

function completo(valores: Record<FormaPagamento, Centavos | null>): valores is Record<FormaPagamento, Centavos> {
  return Object.values(valores).every((v) => v !== null);
}
