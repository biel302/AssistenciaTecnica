"use server";
import { gravar } from "@/app/_ui/gravar";
import { type Resultado, tentar } from "@/modules/avisos";
import { buscarClientes, type ClienteEncontrado } from "@/modules/clientes";
import { lerReais } from "@/modules/dinheiro";
import {
  abrirOs,
  adicionarItem,
  type Correcao,
  baixarSaldo,
  corrigirOs,
  lerNumero,
  lerSenha,
  mudarSituacao,
  registrarNota,
  registrarRetirada,
  registrarTeste,
  removerItem,
  removerNota,
} from "@/modules/ordem-servico";
import type {
  Momento,
  ResultadoTeste,
  SituacaoOs,
  TipoAparelho,
  TipoItem,
  TipoNota,
} from "@/modules/ordem-servico/regras";
import { lerTelefone, TELEFONE_INVALIDO } from "@/modules/telefone";

// O que chega aqui vem do navegador e pode ser forjado. Quem confere acesso à
// loja, situação permitida e formato é o banco; a recusa vira aviso em `tentar`.

interface Alvo {
  lojaId: string;
  osId: string;
}

export async function acaoBuscarClientes(lojaId: string, texto: string): Promise<Resultado<ClienteEncontrado[]>> {
  return tentar(() => buscarClientes(lojaId, texto));
}

export interface NovaOs {
  id: string;
  lojaId: string;
  cliente: { id: string } | { nome: string; telefone: string };
  tipoAparelho: TipoAparelho;
  modelo: string;
  relato: string;
  testes: Record<string, ResultadoTeste>;
  numeroSerie: string;
  acessorios: string;
  prazo: string;
  senha: string;
}

export async function acaoAbrirOs(
  nova: NovaOs,
): Promise<Resultado<{ id: string; numero: number }> & { jaAberta?: number }> {
  let cliente: { id: string } | { nome: string; telefone: string | null };
  if ("id" in nova.cliente) cliente = nova.cliente;
  else {
    const telefone = nova.cliente.telefone.trim() ? lerTelefone(nova.cliente.telefone) : null;
    if (nova.cliente.telefone.trim() && !telefone) return { ok: false, codigo: "campo", aviso: TELEFONE_INVALIDO };
    cliente = { nome: nova.cliente.nome, telefone };
  }
  const aberta = await tentar(() => abrirOs({ ...nova, cliente }));
  if (aberta.ok || aberta.codigo !== "os_ja_aberta") return aberta;
  return { ...aberta, jaAberta: await lerNumero({ lojaId: nova.lojaId, osId: nova.id }) };
}

export async function acaoLerSenha(os: Alvo): Promise<Resultado<string | null>> {
  return tentar(() => lerSenha(os));
}

export async function acaoMudarSituacao(
  os: Alvo,
  para: Exclude<SituacaoOs, "aberta">,
  motivo: string | null,
): Promise<Resultado> {
  return gravar(() => mudarSituacao(os, para, motivo));
}

export async function acaoRegistrarRetirada(os: Alvo): Promise<Resultado> {
  return gravar(() => registrarRetirada(os));
}

export async function acaoRegistrarTeste(
  os: Alvo,
  teste: { momento: Momento; item: string; resultado: ResultadoTeste },
): Promise<Resultado> {
  return gravar(() => registrarTeste(os, teste));
}

export async function acaoAdicionarItem(
  os: Alvo,
  item: { tipo: TipoItem; descricao: string; valor: string },
): Promise<Resultado> {
  const valor = lerReais(item.valor);
  if (!item.descricao.trim() || valor === null) {
    return { ok: false, codigo: "campo", aviso: "Informe a descrição e um valor como 120,00." };
  }
  return gravar(() => adicionarItem(os, { ...item, valor }));
}

export async function acaoRemoverItem(lojaId: string, itemId: string): Promise<Resultado> {
  return gravar(() => removerItem(lojaId, itemId));
}

export async function acaoCorrigirOs(os: Alvo, dados: Correcao): Promise<Resultado> {
  if ([dados.modelo, dados.relato, dados.clienteNome].some((v) => v?.trim() === "")) {
    return { ok: false, codigo: "campo", aviso: "O cliente, o aparelho e o relato não podem ficar vazios." };
  }
  if (!dados.clienteTelefone?.trim()) return gravar(() => corrigirOs(os, dados));
  const clienteTelefone = lerTelefone(dados.clienteTelefone);
  if (!clienteTelefone) return { ok: false, codigo: "telefone_invalido", aviso: TELEFONE_INVALIDO };
  return gravar(() => corrigirOs(os, { ...dados, clienteTelefone }));
}

export async function acaoRegistrarNota(os: Alvo, nota: { tipo: TipoNota; numero: string; link: string }): Promise<Resultado> {
  const link = nota.link.trim();
  if (!nota.numero.trim()) return { ok: false, codigo: "nota_sem_numero", aviso: "Informe o número da nota." };
  if (link && !/^https:\/\/\S+$/.test(link)) {
    return { ok: false, codigo: "link_da_nota", aviso: "O link precisa começar com https:// e não ter espaços." };
  }
  return gravar(() => registrarNota(os, { ...nota, link }));
}

export async function acaoRemoverNota(lojaId: string, notaId: string): Promise<Resultado> {
  return gravar(() => removerNota(lojaId, notaId));
}

export async function acaoBaixarSaldo(os: Alvo, motivo: string): Promise<Resultado> {
  if (!motivo.trim()) return { ok: false, codigo: "campo", aviso: "Informe o motivo." };
  return gravar(() => baixarSaldo(os, motivo));
}
