"use server";
import { gravar } from "@/app/_ui/gravar";
import { trocarMinhaSenha } from "@/modules/acesso";
import type { Papel } from "@/modules/acesso/papeis";
import { type Resultado, tentar } from "@/modules/avisos";
import { DOCUMENTO_INVALIDO, lerDocumento } from "@/modules/documento";
import { cancelarLink, criarConvite, gerarLinkDeSenha, mudarPapel, removerMembro } from "@/modules/equipe";
import { salvarLoja } from "@/modules/loja";
import { lerTelefone, TELEFONE_INVALIDO } from "@/modules/telefone";

export interface TextosDaLoja {
  nome: string;
  documento: string;
  telefone: string;
  endereco: string;
}

export async function acaoSalvarLoja(lojaId: string, textos: TextosDaLoja): Promise<Resultado> {
  const recusar = (codigo: string, aviso: string): Resultado => ({ ok: false, codigo, aviso });
  const nome = textos.nome.trim();
  const documento = lerDocumento(textos.documento);
  const telefone = lerTelefone(textos.telefone);
  if (!nome) return recusar("nome_vazio", "Informe o nome da loja.");
  if (textos.documento.trim() && !documento) return recusar("documento_invalido", DOCUMENTO_INVALIDO);
  if (textos.telefone.trim() && !telefone) return recusar("telefone_invalido", TELEFONE_INVALIDO);
  return gravar(() => salvarLoja(lojaId, { nome, documento, telefone, endereco: textos.endereco.trim() || null }));
}

/** Devolve o token do convite. */
export async function acaoConvidar(lojaId: string, papel: Papel): Promise<Resultado<string>> {
  return gravar(() => criarConvite(lojaId, papel));
}

export async function acaoGerarLinkDeSenha(lojaId: string, usuarioId: string): Promise<Resultado<string>> {
  return gravar(() => gerarLinkDeSenha(lojaId, usuarioId));
}

export async function acaoCancelarLink(id: string): Promise<Resultado> {
  return gravar(() => cancelarLink(id));
}

export async function acaoMudarPapel(lojaId: string, usuarioId: string, papel: Papel): Promise<Resultado> {
  return gravar(() => mudarPapel(lojaId, usuarioId, papel));
}

export async function acaoRemoverMembro(lojaId: string, usuarioId: string): Promise<Resultado> {
  return gravar(() => removerMembro(lojaId, usuarioId));
}

export async function acaoTrocarMinhaSenha(atual: string, nova: string): Promise<Resultado> {
  return tentar(() => trocarMinhaSenha(atual, nova));
}
