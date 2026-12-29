import { temSessao } from "@/modules/acesso";
import { AVISOS } from "./textos";

export type Resultado<T = unknown> =
  | { ok: true; valor: T }
  | { ok: false; codigo: string; aviso: string };

/**
 * Executa uma gravação e transforma a recusa do banco em aviso para o usuário.
 * Um erro desconhecido vai para o log e vira um aviso genérico, nunca um sucesso.
 */
export async function tentar<T>(gravar: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, valor: await gravar() };
  } catch (erro) {
    const codigo = (erro instanceof Error && /^\w+/.exec(erro.message)?.[0]) || "";
    const aviso = AVISOS[codigo];
    if (aviso !== undefined) return { ok: false, codigo, aviso };
    if (!(await temSessao())) {
      return {
        ok: false,
        codigo: "sessao_terminada",
        aviso: "Sua sessão terminou. Entre de novo em outra aba e repita aqui: o que você digitou continua na tela.",
      };
    }
    // Só a mensagem: os detalhes do Postgres trazem nome e telefone do cliente.
    console.error("Gravação recusada:", erro instanceof Error ? erro.message : typeof erro);
    return {
      ok: false,
      codigo: "desconhecido",
      aviso: "Não foi possível salvar. Confira os dados e tente de novo.",
    };
  }
}
