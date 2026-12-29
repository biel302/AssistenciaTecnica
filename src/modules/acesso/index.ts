import { bancoDaSessao } from "@/platform/banco";

/** Devolve false quando o e-mail ou a senha não conferem. */
export async function entrar(email: string, senha: string): Promise<boolean> {
  const banco = await bancoDaSessao();
  const { error } = await banco.auth.signInWithPassword({ email, password: senha });
  if (error?.code === "invalid_credentials" || error?.code === "validation_failed") return false;
  if (error) throw error;
  return true;
}

export async function sair(): Promise<void> {
  const banco = await bancoDaSessao();
  const { error } = await banco.auth.signOut({ scope: "local" });
  if (error) throw error;
}

export async function minhasLojas() {
  const banco = await bancoDaSessao();
  const { data } = await banco.from("lojas").select("id, nome").order("nome").throwOnError();
  return data;
}

/** Primeiro acesso: cria a loja e coloca quem criou como membro. */
export async function criarLoja(nome: string, seuNome: string): Promise<void> {
  const banco = await bancoDaSessao();
  await banco.rpc("criar_loja", { p_nome: nome, p_seu_nome: seuNome }).throwOnError();
}

/** Falha de rede conta como "tem": o aviso certo nesse caso é outro. Renovação recusada, não. */
export async function temSessao(): Promise<boolean> {
  const banco = await bancoDaSessao();
  const { data, error } = await banco.auth.getClaims();
  return Boolean(data) || error?.name === "AuthRetryableFetchError";
}
