"use server";
import { gravar } from "@/app/_ui/gravar";
import { criarConviteDeLoja } from "@/modules/administracao";
import type { Resultado } from "@/modules/avisos";
import { cancelarLink, gerarLinkDeSenha } from "@/modules/equipe";

export async function acaoConvidarLoja(): Promise<Resultado<string>> {
  return gravar(criarConviteDeLoja);
}

export async function acaoCancelarConvite(id: string): Promise<Resultado> {
  return gravar(() => cancelarLink(id));
}

export async function acaoSenhaDoDono(lojaId: string, usuarioId: string): Promise<Resultado<string>> {
  return gravar(() => gerarLinkDeSenha(lojaId, usuarioId));
}
