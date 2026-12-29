import { type Centavos, escreverReais } from "@/modules/dinheiro";

/** Contado menos esperado, em palavras. */
export function escreverDiferenca(diferenca: Centavos): string {
  if (diferenca === 0) return "Confere";
  return `${diferenca < 0 ? "Faltam" : "Sobram"} ${escreverReais(diferenca).replace("-", "")}`;
}
