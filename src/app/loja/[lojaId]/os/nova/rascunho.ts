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
const chave = (lojaId: string) => `nova-os:${lojaId}`;

type CampoNovo = "numeroSerie" | "acessorios" | "prazo";
type RascunhoAntigo = Omit<Rascunho, CampoNovo> & Partial<Pick<Rascunho, CampoNovo>>;

export function lerRascunho(lojaId: string): Rascunho | null {
  const guardado = sessionStorage.getItem(chave(lojaId));
  if (guardado === null) return null;
  // Um rascunho de antes de uma atualização do sistema pode não ter os campos novos.
  return { numeroSerie: "", acessorios: "", prazo: "", ...(JSON.parse(guardado) as RascunhoAntigo) };
}

export function guardarRascunho(lojaId: string, rascunho: Rascunho) {
  sessionStorage.setItem(chave(lojaId), JSON.stringify(rascunho));
}

export function apagarRascunho(lojaId: string) {
  sessionStorage.removeItem(chave(lojaId));
}
