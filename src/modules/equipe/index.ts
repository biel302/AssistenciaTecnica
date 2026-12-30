import type { Papel } from "@/modules/acesso/papeis";
import { bancoDaSessao } from "@/platform/banco";

export interface Membro {
  usuarioId: string;
  nome: string;
  papel: Papel;
}

export interface LinkDaEquipe {
  id: string;
  /** Com que papel a pessoa entra; null no link de senha. */
  papel: Papel | null;
  /** De quem é a senha; null no convite para entrar na equipe. */
  para: string | null;
  por: string;
  expiraEm: string;
  /** Só links de senha aparecem depois de usados. */
  usadoEm: string | null;
}

/** Para o dono e o gerente, que só vê os convites que pode cancelar. */
export async function lerEquipe(lojaId: string): Promise<{ membros: Membro[]; links: LinkDaEquipe[] }> {
  const banco = await bancoDaSessao();
  const [membros, links] = await Promise.all([
    banco
      .from("membros")
      .select("usuario_id, nome, papel")
      .eq("loja_id", lojaId)
      .is("removido_em", null)
      .order("papel")
      .order("nome")
      .throwOnError(),
    banco.rpc("links_da_equipe", { p_loja_id: lojaId }).throwOnError(),
  ]);
  return {
    membros: membros.data.map((m) => ({ usuarioId: m.usuario_id, nome: m.nome, papel: m.papel })),
    // O gerador de tipos não sabe quais colunas de função podem vir vazias.
    links: links.data.map((l: LinhaDoLink) => ({
      id: l.id,
      papel: l.papel,
      para: l.para_nome,
      por: l.por_nome,
      expiraEm: l.expira_em,
      usadoEm: l.usado_em,
    })),
  };
}
interface LinhaDoLink {
  id: string;
  papel: Papel | null;
  para_nome: string | null;
  por_nome: string;
  expira_em: string;
  usado_em: string | null;
}

/** Devolve o token, que só existe agora: o banco guarda um resumo dele. */
export async function criarConvite(lojaId: string, papel: Papel): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco.rpc("criar_convite", { p_loja_id: lojaId, p_papel: papel }).throwOnError();
  return data;
}

/** O dono gera para quem não é dono; a administração, também para o dono. Vale por 24 horas. */
export async function gerarLinkDeSenha(lojaId: string, usuarioId: string): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("gerar_link_de_senha", { p_loja_id: lojaId, p_usuario_id: usuarioId })
    .throwOnError();
  return data;
}

export async function cancelarLink(id: string): Promise<void> {
  const banco = await bancoDaSessao();
  await banco.rpc("cancelar_link", { p_id: id }).throwOnError();
}

export async function mudarPapel(lojaId: string, usuarioId: string, papel: Papel): Promise<void> {
  const banco = await bancoDaSessao();
  await banco.rpc("mudar_papel", { p_loja_id: lojaId, p_usuario_id: usuarioId, p_papel: papel }).throwOnError();
}

/** Perde o acesso na hora. O nome continua no histórico do que a pessoa fez. */
export async function removerMembro(lojaId: string, usuarioId: string): Promise<void> {
  const banco = await bancoDaSessao();
  await banco.rpc("remover_membro", { p_loja_id: lojaId, p_usuario_id: usuarioId }).throwOnError();
}
