function obrigatoria(nome: string, valor: string | undefined): string {
  if (!valor) throw new Error(`Falta a variável de ambiente ${nome}. Veja .env.example.`);
  return valor;
}

/** Só a chave pública: a de serviço ignora a separação entre lojas e não entra no sistema. */
export function configDoBanco() {
  return {
    url: obrigatoria("SUPABASE_URL", process.env.SUPABASE_URL),
    chave: obrigatoria("SUPABASE_PUBLISHABLE_KEY", process.env.SUPABASE_PUBLISHABLE_KEY),
    // Só o servidor usa a sessão: um script injetado na página não consegue lê-la.
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production" },
  };
}
