import type { OsCompleta } from "@/modules/ordem-servico";

export const PAPEIS = {
  "checklist-de-entrada": "Checklist de entrada",
  "checklist-de-saida": "Checklist de saída",
  garantia: "Garantia",
  venda: "Venda não fiscal",
} as const;
export type Papel = keyof typeof PAPEIS;

export function ehPapel(texto: string): texto is Papel {
  return Object.hasOwn(PAPEIS, texto);
}

/** Por que este papel ainda não vale para esta OS; null se já pode ser impresso. */
export function impedimento(papel: Papel, os: Pick<OsCompleta, "garantia" | "itens" | "situacao">): string | null {
  if (papel === "garantia" && !os.garantia) {
    return "A garantia começa na entrega. Marque a OS como entregue para imprimir.";
  }
  if (papel === "venda") {
    if (!["pronta", "entregue"].includes(os.situacao)) return "A venda só pode ser impressa com a OS pronta ou entregue.";
    if (os.itens.length === 0) return "Esta OS não tem peças nem serviços com valor.";
  }
  return null;
}

/** O papel mais provável para o momento da OS. */
export function papelDoMomento(os: Pick<OsCompleta, "garantia" | "itens" | "naLoja" | "situacao">): Papel {
  if (os.garantia) return "garantia";
  if (!impedimento("venda", os)) return "venda";
  return os.naLoja && os.situacao !== "pronta" ? "checklist-de-entrada" : "checklist-de-saida";
}
