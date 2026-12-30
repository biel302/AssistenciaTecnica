/** Recusas ao trocar a própria senha, além das da função "acesso". Cada uma tem texto em avisos. */
export const RECUSAS_DA_SENHA = ["senha_atual_errada", "senha_repetida"] as const;
export type RecusaDaSenha = (typeof RECUSAS_DA_SENHA)[number] | "senha_curta" | "senha_longa" | "senha_fraca";
