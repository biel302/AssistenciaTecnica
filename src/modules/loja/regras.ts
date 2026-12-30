export interface DadosDaLoja {
  nome: string;
  /** Só letras e dígitos. */
  documento: string | null;
  /** Só dígitos. */
  telefone: string | null;
  endereco: string | null;
}

/** O que o cliente espera ver no papel e a loja ainda não informou. */
export function faltamNaLoja(loja: DadosDaLoja): string[] {
  return [!loja.documento && "CNPJ ou CPF", !loja.telefone && "telefone", !loja.endereco && "endereço"].filter(
    (f) => f !== false,
  );
}
