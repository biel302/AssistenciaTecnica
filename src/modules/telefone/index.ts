/** Só os dígitos, sem o 55 do Brasil nem o zero antes do DDD. */
export function digitosDoTelefone(texto: string): string {
  return texto.replace(/\D/g, "").replace(/^(?:55|0)(?=\d{10,11}$)/, "");
}

/** DDD e número, só dígitos. Null se faltar ou sobrar dígito. */
export function lerTelefone(texto: string): string | null {
  const digitos = digitosDoTelefone(texto);
  return /^[1-9]\d(?:9\d{8}|[2-8]\d{7})$/.test(digitos) ? digitos : null;
}

export function escreverTelefone(digitos: string): string {
  const partes = /^(\d{2})(\d{4,5})(\d{4})$/.exec(digitos);
  return partes ? `(${partes[1] ?? ""}) ${partes[2] ?? ""}-${partes[3] ?? ""}` : digitos;
}

export const TELEFONE_INVALIDO = "Confira o telefone: DDD e número, como (81) 90555-0142.";
