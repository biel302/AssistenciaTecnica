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

/** Enquanto o prazo ainda cobra alguém: depois de pronta, ele já foi cumprido. */
export const SITUACOES_COM_PRAZO: readonly SituacaoOs[] = ["aberta", "aguardando_aprovacao", "em_reparo"];

/** Quais OS um filtro mostra. Sem um dos campos, ele não restringe. */
export interface Recorte {
  nome: string;
  naLoja?: true;
  situacoes?: readonly SituacaoOs[];
  /** Prazo que passou, ou mais de DIAS_PARA_DEMORAR na loja. */
  atraso?: "prazo" | "loja";
}

/**
 * O filtro da lista e a contagem ao lado dele saem daqui, para nunca discordarem.
 * "A receber" depende dos pagamentos: a lista e a contagem dele vêm da view `os_a_receber`.
 */
export const FILTROS = {
  "na-loja": { nome: "Na loja", naLoja: true },
  "prazo-vencido": { nome: "Prazo vencido", naLoja: true, situacoes: SITUACOES_COM_PRAZO, atraso: "prazo" },
  demorando: { nome: "Demorando", naLoja: true, atraso: "loja" },
  "aguardando-aprovacao": { nome: "Aguardando aprovação", situacoes: ["aguardando_aprovacao"] },
  prontas: { nome: "Prontas", situacoes: ["pronta"] },
  "para-devolver": { nome: "Para devolver", naLoja: true, situacoes: ["nao_aprovada", "sem_solucao", "cancelada"] },
  "a-receber": { nome: "A receber" },
  entregues: { nome: "Entregues", situacoes: ["entregue"] },
  "nao-realizadas": { nome: "Não realizadas", situacoes: ["nao_aprovada", "sem_solucao"] },
  canceladas: { nome: "Canceladas", situacoes: ["cancelada"] },
  todas: { nome: "Todas" },
} as const satisfies Record<string, Recorte>;
export type Filtro = keyof typeof FILTROS;

export function ehFiltro(texto: unknown): texto is Filtro {
  return typeof texto === "string" && Object.hasOwn(FILTROS, texto);
}
