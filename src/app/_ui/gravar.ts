import { refresh } from "next/cache";
import { type Resultado, tentar } from "@/modules/avisos";

/** Grava e atualiza a tela. Só para ações de servidor. */
export async function gravar(acao: () => Promise<unknown>): Promise<Resultado> {
  const resultado = await tentar(acao);
  // Também na recusa: ela costuma significar que outra pessoa mudou o registro. Sem sessão
  // não: recarregar levaria embora o que a pessoa digitou.
  if (resultado.ok || resultado.codigo !== "sessao_terminada") refresh();
  return resultado;
}
