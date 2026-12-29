declare const marca: unique symbol;

/**
 * Valor em centavos inteiros. Só nasce de `centavos` ou `lerReais`, então um
 * número em reais não entra no lugar por engano.
 */
export type Centavos = number & { readonly [marca]: "Centavos" };

export function centavos(valor: number): Centavos {
  if (!Number.isSafeInteger(valor)) {
    throw new RangeError(`${valor} não é um valor inteiro de centavos.`);
  }
  return valor as Centavos;
}

const REAIS = /^(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

/** Lê o que o usuário digitou ("1.234,56"). Devolve null se não for um valor em reais. */
export function lerReais(texto: string): Centavos | null {
  const partes = REAIS.exec(texto.trim());
  if (!partes?.[1]) return null;
  const valor = Number(partes[1].replaceAll(".", "") + (partes[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(valor) ? centavos(valor) : null;
}

const formato = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function escreverReais(valor: Centavos): string {
  return formato.format(valor / 100);
}
