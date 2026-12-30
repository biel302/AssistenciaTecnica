import { notFound } from "next/navigation";
import { posso } from "@/modules/acesso";
import type { Permissao } from "@/modules/acesso/papeis";

/** No começo da tela que o papel da pessoa não alcança: para ela, a tela não existe. */
export async function exigir(lojaId: string, permissao: Permissao): Promise<void> {
  if (!(await posso(lojaId, permissao))) notFound();
}
