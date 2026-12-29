import { type Centavos, escreverReais } from "@/modules/dinheiro";

/** O resultado do caixa inteiro. */
export function escreverResultado({ diferenca, confere }: { diferenca: Centavos; confere: boolean }): string {
  return diferenca === 0 && !confere ? "Formas trocadas" : escreverDiferenca(diferenca);
}

/** Contado menos esperado, em palavras. */
export function escreverDiferenca(diferenca: Centavos): string {
  if (diferenca === 0) return "Confere";
  return `${diferenca < 0 ? "Faltam" : "Sobram"} ${escreverReais(diferenca).replace("-", "")}`;
}
