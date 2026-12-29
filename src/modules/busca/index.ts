import { digitosDoTelefone } from "@/modules/telefone";

/**
 * Transforma o que a pessoa digitou em padrões ILIKE, um por palavra, no mesmo
 * formato da coluna `busca` do banco: minúsculo, sem acento, telefone só com dígitos.
 */
export function padroesDeBusca(texto: string): string[] {
  const limpo = texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    // "OS 12000" e "#12000" são o número da OS.
    .replace(/^(?:os|#)\s*#?(?=\d+$)/, "");
  const palavras = /^[\d\s()+-]+$/.test(limpo) ? [digitosDoTelefone(limpo)] : limpo.split(/\s+/);
  return palavras.filter(Boolean).map((p) => `%${p.replace(/[\\%_]/g, "\\$&")}%`);
}
