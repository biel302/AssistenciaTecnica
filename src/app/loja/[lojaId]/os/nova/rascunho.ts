import type { ResultadoTeste, TipoAparelho } from "@/modules/ordem-servico/regras";
import type { ClienteDaOs } from "./escolher-cliente";

export interface Rascunho {
  id: string;
  cliente: ClienteDaOs;
  tipo: TipoAparelho;
  modelo: string;
  relato: string;
  /** Por tipo: trocar o tipo e voltar não perde o que já foi testado. */
  testes: Partial<Record<TipoAparelho, Record<string, ResultadoTeste>>>;
}

// Só nesta aba e só até fechá-la: tem nome e telefone do cliente.
const chave = (lojaId: string) => `nova-os:${lojaId}`;

export function lerRascunho(lojaId: string): Rascunho | null {
  const guardado = sessionStorage.getItem(chave(lojaId));
  return guardado === null ? null : (JSON.parse(guardado) as Rascunho);
}

export function guardarRascunho(lojaId: string, rascunho: Rascunho) {
  sessionStorage.setItem(chave(lojaId), JSON.stringify(rascunho));
}

export function apagarRascunho(lojaId: string) {
  sessionStorage.removeItem(chave(lojaId));
}
