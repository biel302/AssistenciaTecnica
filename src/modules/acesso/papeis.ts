import { Constants, type Database } from "@/platform/banco.types";

export type Papel = Database["public"]["Enums"]["papel"];

/** Do que pode mais para o que pode menos: cada um pode tudo o que o seguinte pode. */
export const PAPEIS = Constants.public.Enums.papel;

/** Até que papel cada coisa é permitida. Quem impede de verdade é o banco; um teste confere que os dois concordam. */
const ATE = {
  /** Abrir e entregar OS, clientes, notas e papéis impressos. */
  atender: "atendente",
  /** Ver o dinheiro, receber e lançar. */
  caixa: "atendente",
  /** Estornar e dar baixa. */
  estornar: "gerente",
  /** Convidar e remover atendentes e técnicos. */
  equipe: "gerente",
  /** Dados da loja, papéis das pessoas, gerentes e senhas da equipe. */
  loja: "dono",
} as const satisfies Record<string, Papel>;
export type Permissao = keyof typeof ATE;

export const papelPode = (papel: Papel, permissao: Permissao): boolean =>
  PAPEIS.indexOf(papel) <= PAPEIS.indexOf(ATE[permissao]);

/** De quem este papel cuida: convida e remove. */
export const cuidaDe = (papel: Papel, outro: Papel): boolean =>
  papelPode(papel, outro === "dono" || outro === "gerente" ? "loja" : "equipe");
