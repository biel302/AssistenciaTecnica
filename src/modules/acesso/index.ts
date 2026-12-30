import { cache } from "react";
import { bancoDaSessao } from "@/platform/banco";
import { chamarFuncaoDeAcesso } from "@/platform/funcao-de-acesso";
import { type Papel, papelPode, type Permissao } from "./papeis";
import type { RecusaDaSenha } from "./recusas";


async function quemSou(): Promise<{ id: string; email: string } | null> {
  const banco = await bancoDaSessao();
  const { data } = await banco.auth.getClaims();
  return data ? { id: data.claims.sub, email: data.claims.email ?? "" } : null;
}

export async function meuEmail(): Promise<string | null> {
  return (await quemSou())?.email ?? null;
}

/** Devolve false quando o e-mail ou a senha não conferem. */
export async function entrar(email: string, senha: string): Promise<boolean> {
  const banco = await bancoDaSessao();
  const { error } = await banco.auth.signInWithPassword({ email, password: senha });
  if (error?.code === "invalid_credentials" || error?.code === "validation_failed") return false;
  if (error) throw error;
  return true;
}

export async function sair(): Promise<void> {
  const banco = await bancoDaSessao();
  const { error } = await banco.auth.signOut({ scope: "local" });
  if (error) throw error;
}

/** As lojas em que a pessoa trabalha e o papel dela em cada uma. Lido uma vez por tela. */
export const minhasLojas = cache(async () => {
  const eu = await quemSou();
  if (!eu) return [];
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("membros")
    .select("papel, lojas(id, nome)")
    .eq("usuario_id", eu.id)
    .is("removido_em", null)
    .throwOnError();
  return data
    .map(({ papel, lojas: { id, nome } }) => ({ id, nome, papel }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
});

/** Null para quem não é da loja. */
export async function meuPapel(lojaId: string): Promise<Papel | null> {
  return (await minhasLojas()).find((l) => l.id === lojaId)?.papel ?? null;
}

/** Decide o que a tela mostra. Quem impede de verdade é o banco. */
export async function posso(lojaId: string, permissao: Permissao): Promise<boolean> {
  const papel = await meuPapel(lojaId);
  return papel !== null && papelPode(papel, permissao);
}

export const souAdministrador = cache(async (): Promise<boolean> => {
  const banco = await bancoDaSessao();
  const { data } = await banco.rpc("sou_administrador").throwOnError();
  return data;
});

export type LinkConferido =
  | { finalidade: "equipe"; loja: string }
  | { finalidade: "loja_nova" }
  /** Pessoa: de quem é a senha. */
  | { finalidade: "nova_senha"; pessoa: string };

/** Diz para que serve o link, sem gastá-lo. Lança `link_invalido`, `link_vencido` ou `link_ja_usado`. */
export async function conferirLink(token: string): Promise<LinkConferido> {
  const { finalidade, loja_nome: loja, pessoa_nome: pessoa } = (await chamarFuncaoDeAcesso({ acao: "conferir", token })) as {
    finalidade?: unknown;
    loja_nome?: unknown;
    pessoa_nome?: unknown;
  };
  if (finalidade === "loja_nova") return { finalidade };
  if (finalidade === "equipe" && typeof loja === "string") return { finalidade, loja };
  if (finalidade === "nova_senha" && typeof pessoa === "string") return { finalidade, pessoa };
  throw new Error("conferir_link devolveu um link incompleto.");
}

/** Cadastro só existe com convite: o Supabase recusa criar conta de outro jeito. */
export async function criarConta(token: string, email: string, senha: string): Promise<void> {
  await chamarFuncaoDeAcesso({ acao: "criar_conta", token, email, senha });
}

/** Gasta o link e devolve o e-mail da conta. Todas as sessões abertas dela terminam. */
export async function trocarSenhaPorLink(token: string, senha: string): Promise<string> {
  const { email } = (await chamarFuncaoDeAcesso({ acao: "trocar_senha", token, senha })) as { email: string };
  return email;
}

/** Devolve a loja em que a pessoa logada acabou de entrar. */
export async function aceitarConvite(token: string, nome: string): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco.rpc("aceitar_convite", { p_token: token, p_nome: nome }).throwOnError();
  return data;
}

export async function criarLoja(token: string, nome: string, seuNome: string): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco.rpc("criar_loja", { p_token: token, p_nome: nome, p_seu_nome: seuNome }).throwOnError();
  return data;
}

const recusarSenha = (codigo: RecusaDaSenha) => new Error(codigo);

/** Nos outros aparelhos, a pessoa entra de novo. */
export async function trocarMinhaSenha(atual: string, nova: string): Promise<void> {
  if (nova.length < 8) throw recusarSenha("senha_curta");
  if (new TextEncoder().encode(nova).length > 72) throw recusarSenha("senha_longa");
  const email = await meuEmail();
  // Uma sessão esquecida aberta não basta para tomar a conta.
  if (!email || !(await entrar(email, atual))) throw recusarSenha("senha_atual_errada");
  const banco = await bancoDaSessao();
  const { error } = await banco.auth.updateUser({ password: nova, current_password: atual });
  if (error?.code === "same_password") throw recusarSenha("senha_repetida");
  if (error?.code === "weak_password") throw recusarSenha("senha_fraca");
  if (error) throw error;
  const { error: aoSair } = await banco.auth.signOut({ scope: "others" });
  if (aoSair) throw aoSair;
}

/** Falha de rede conta como "tem": o aviso certo nesse caso é outro. Renovação recusada, não. */
export async function temSessao(): Promise<boolean> {
  const banco = await bancoDaSessao();
  const { data, error } = await banco.auth.getClaims();
  return Boolean(data) || error?.name === "AuthRetryableFetchError";
}
