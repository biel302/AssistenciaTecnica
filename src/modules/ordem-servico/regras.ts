import type { Database } from "@/platform/banco.types";

type Enums = Database["public"]["Enums"];
export type SituacaoOs = Enums["situacao_os"];
export type TipoAparelho = Enums["tipo_aparelho"];
export type ResultadoTeste = Enums["resultado_teste"];
export type Momento = Enums["momento_checklist"];
export type TipoItem = Enums["tipo_item"];
export type TipoNota = Enums["tipo_nota"];

/** Acima disto, um aparelho que continua na loja aparece como "demorando". */
export const DIAS_PARA_DEMORAR = 7;

/**
 * O filtro da lista e a contagem ao lado dele saem daqui, para nunca discordarem.
 * "A receber" depende dos pagamentos: a lista e a contagem dele vêm da view `os_a_receber`.
 */
export const FILTROS = {
  "na-loja": { nome: "Na loja", naLoja: true, situacoes: null },
  "aguardando-aprovacao": { nome: "Aguardando aprovação", naLoja: null, situacoes: ["aguardando_aprovacao"] },
  prontas: { nome: "Prontas", naLoja: null, situacoes: ["pronta"] },
  "a-receber": { nome: "A receber", naLoja: null, situacoes: null },
  entregues: { nome: "Entregues", naLoja: null, situacoes: ["entregue"] },
  "nao-realizadas": { nome: "Não realizadas", naLoja: null, situacoes: ["nao_aprovada", "sem_solucao"] },
  canceladas: { nome: "Canceladas", naLoja: null, situacoes: ["cancelada"] },
  todas: { nome: "Todas", naLoja: null, situacoes: null },
} as const satisfies Record<
  string,
  { nome: string; naLoja: true | null; situacoes: readonly SituacaoOs[] | null }
>;
export type Filtro = keyof typeof FILTROS;

export function ehFiltro(texto: unknown): texto is Filtro {
  return typeof texto === "string" && Object.hasOwn(FILTROS, texto);
}
