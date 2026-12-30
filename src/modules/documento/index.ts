/** CPF ou CNPJ sem pontuação, com os dígitos verificadores conferidos. Null se não for um. */
export function lerDocumento(texto: string): string | null {
  const limpo = texto.toUpperCase().replace(/[\s./-]/g, "");
  // Desde julho de 2026 o CNPJ pode ter letras nas doze primeiras posições.
  if (!/^(?:\d{11}|[\dA-Z]{12}\d{2})$/.test(limpo) || /^(.)\1*$/.test(limpo)) return null;
  const base = limpo.slice(0, -2);
  const primeiro = digito(base);
  return base + primeiro + digito(base + primeiro) === limpo ? limpo : null;
}

/** Módulo 11. No CPF os pesos crescem sem parar; no CNPJ voltam a 2 depois do 9. */
function digito(base: string): string {
  const maiorPeso = base.length < 11 ? 11 : 9;
  const soma = Array.from(base).reverse().reduce((total, letra, i) => {
    return total + (letra.charCodeAt(0) - 48) * (2 + (i % (maiorPeso - 1)));
  }, 0);
  const resto = soma % 11;
  return String(resto < 2 ? 0 : 11 - resto);
}

export function escreverDocumento(limpo: string): string {
  return `${limpo.length === 11 ? "CPF" : "CNPJ"} ${pontuarDocumento(limpo)}`;
}

export function pontuarDocumento(limpo: string): string {
  return limpo.length === 11
    ? limpo.replace(/^(.{3})(.{3})(.{3})(.{2})$/, "$1.$2.$3-$4")
    : limpo.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5");
}

export const DOCUMENTO_INVALIDO = "Confira o CPF ou CNPJ: falta algum caractere ou um deles está errado.";
