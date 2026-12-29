"use server";
import { refresh } from "next/cache";
import { type Resultado, tentar } from "@/modules/avisos";
import { lerDocumento } from "@/modules/documento";
import { salvarLoja } from "@/modules/loja";
import { lerTelefone } from "@/modules/telefone";
import { TELEFONE_INVALIDO } from "../../nomes";

export interface TextosDaLoja {
  nome: string;
  documento: string;
  telefone: string;
  endereco: string;
}

export async function acaoSalvarLoja(lojaId: string, textos: TextosDaLoja): Promise<Resultado> {
  const recusar = (aviso: string): Resultado => ({ ok: false, codigo: "campo", aviso });
  const nome = textos.nome.trim();
  const documento = lerDocumento(textos.documento);
  const telefone = lerTelefone(textos.telefone);
  if (!nome) return recusar("Informe o nome da loja.");
  if (textos.documento.trim() && !documento) return recusar("Confira o CNPJ ou CPF: algum caractere não bate.");
  if (textos.telefone.trim() && !telefone) return recusar(TELEFONE_INVALIDO);
  const resultado = await tentar(() =>
    salvarLoja(lojaId, { nome, documento, telefone, endereco: textos.endereco.trim() || null }),
  );
  if (resultado.ok) refresh();
  return resultado;
}
