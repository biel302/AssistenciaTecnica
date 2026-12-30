"use server";
import { gravar } from "@/app/_ui/gravar";
import type { Resultado } from "@/modules/avisos";
import { corrigirCliente } from "@/modules/clientes";
import { DOCUMENTO_INVALIDO, lerDocumento } from "@/modules/documento";
import { lerTelefone, TELEFONE_INVALIDO } from "@/modules/telefone";

export interface TextosDoCliente {
  nome: string;
  telefone: string;
  documento: string;
  email: string;
}

/** Recebe só os campos que a pessoa mudou; vazio apaga. */
export async function acaoCorrigirCliente(lojaId: string, clienteId: string, mudou: Partial<TextosDoCliente>): Promise<Resultado> {
  const recusar = (codigo: string, aviso: string): Resultado => ({ ok: false, codigo, aviso });
  const dados = { ...mudou };
  if (dados.nome !== undefined && !dados.nome.trim()) return recusar("nome_vazio", "Informe o nome do cliente.");
  if (dados.telefone?.trim()) {
    const telefone = lerTelefone(dados.telefone);
    if (!telefone) return recusar("telefone_invalido", TELEFONE_INVALIDO);
    dados.telefone = telefone;
  }
  if (dados.documento?.trim()) {
    const documento = lerDocumento(dados.documento);
    if (!documento) return recusar("documento_invalido", DOCUMENTO_INVALIDO);
    dados.documento = documento;
  }
  if (dados.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email.trim())) return recusar("email_invalido", "Confira o e-mail.");
  return gravar(() => corrigirCliente(lojaId, clienteId, dados));
}
