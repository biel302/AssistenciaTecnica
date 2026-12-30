import type { ResultadoTeste, TipoAparelho } from "@/modules/ordem-servico/regras";
import type { ClienteDaOs } from "./escolher-cliente";

export interface Rascunho {
  id: string;
  cliente: ClienteDaOs;
  tipo: TipoAparelho;
  modelo: string;
  relato: string;
  numeroSerie: string;
  acessorios: string;
  prazo: string;
  /** Por tipo: trocar o tipo e voltar não perde o que já foi testado. */
  testes: Partial<Record<TipoAparelho, Record<string, ResultadoTeste>>>;
}

// Só nesta aba e só até fechá-la: tem nome e telefone do cliente. A senha do aparelho nem isso:
// não faz parte do rascunho.
const chave = (qual: string) => `nova-os:${qual}`;

type CampoNovo = "numeroSerie" | "acessorios" | "prazo";
type RascunhoAntigo = Omit<Rascunho, CampoNovo> & Partial<Pick<Rascunho, CampoNovo>>;

export function lerRascunho(qual: string): Rascunho | null {
  const guardado = sessionStorage.getItem(chave(qual));
  if (guardado === null) return null;
  // Um rascunho de antes de uma atualização do sistema pode não ter os campos novos.
  return { numeroSerie: "", acessorios: "", prazo: "", ...(JSON.parse(guardado) as RascunhoAntigo) };
}

export function guardarRascunho(qual: string, rascunho: Rascunho) {
  sessionStorage.setItem(chave(qual), JSON.stringify(rascunho));
}

export function apagarRascunho(qual: string) {
  sessionStorage.removeItem(chave(qual));
}
