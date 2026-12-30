"use server";
import { refresh } from "next/cache";
import { aceitarConvite, conferirLink, criarConta, criarLoja, entrar, type LinkConferido, sair, trocarSenhaPorLink } from "@/modules/acesso";
import { type Resultado, tentar } from "@/modules/avisos";

/** Quem chega por um link ainda não tem sessão: o aviso de sessão terminada não se aplica. */
async function semSessao<T>(acao: () => Promise<T>): Promise<Resultado<T>> {
  const resultado = await tentar(acao);
  if (resultado.ok || (resultado.codigo !== "sessao_terminada" && resultado.codigo !== "desconhecido")) return resultado;
  return { ...resultado, aviso: "Não foi possível agora. Tente de novo em instantes." };
}

const recusar = (aviso: string): { ok: false; codigo: string; aviso: string } => ({ ok: false, codigo: "campo", aviso });

export async function acaoConferirLink(token: string): Promise<Resultado<LinkConferido>> {
  return semSessao(() => conferirLink(token));
}

/** Entra na equipe ou cria a loja, criando a conta antes se preciso. Devolve o id da loja. */
export async function acaoUsarConvite(
  token: string,
  dados: {
    nome: string;
    /** Só no convite para loja nova. */
    loja: string | null;
    /** Null: usa a conta que já está conectada. */
    conta: { nova: boolean; email: string; senha: string } | null;
  },
): Promise<Resultado<string>> {
  const { nome, loja, conta } = dados;
  if (!nome.trim()) return recusar("Informe o seu nome.");
  if (loja !== null && !loja.trim()) return recusar("Informe o nome da loja.");
  if (conta) {
    if (conta.nova) {
      const criada = await semSessao(() => criarConta(token, conta.email, conta.senha));
      if (!criada.ok) return criada;
    }
    const entrou = await semSessao(() => entrar(conta.email.trim(), conta.senha));
    if (!entrou.ok) return entrou;
    if (!entrou.valor) return { ok: false, codigo: "senha_nao_confere", aviso: "E-mail ou senha não conferem." };
  }
  return semSessao(() => (loja === null ? aceitarConvite(token, nome) : criarLoja(token, loja, nome)));
}

export async function acaoUsarOutraConta(): Promise<Resultado> {
  const saiu = await semSessao(sair);
  refresh();
  return saiu;
}

/** Troca a senha e já entra com ela. */
export async function acaoTrocarSenhaPorLink(token: string, senha: string): Promise<Resultado<{ entrou: boolean }>> {
  const trocada = await semSessao(() => trocarSenhaPorLink(token, senha));
  if (!trocada.ok) return trocada;
  const entrou = await semSessao(() => entrar(trocada.valor, senha));
  return { ok: true, valor: { entrou: entrou.ok && entrou.valor } };
}
