import type { Metadata } from "next";
import { lerCliente } from "@/modules/clientes";
import { lerModelosDeChecklist } from "@/modules/ordem-servico";
import { VoltarParaLista } from "../voltar-para-lista";
import { FormularioNovaOs } from "./formulario";
import { exigir } from "../../exigir";

export const metadata: Metadata = { title: "Nova OS" };

export default async function Nova({ params, searchParams }: PageProps<"/loja/[lojaId]/os/nova">) {
  const { lojaId } = await params;
  await exigir(lojaId, "atender");
  const { cliente: id } = await searchParams;
  const [modelos, cliente] = await Promise.all([
    lerModelosDeChecklist(),
    typeof id === "string" && /^[\da-f-]{36}$/.test(id) ? lerCliente(lojaId, id) : null,
  ]);
  return (
    <>
      <VoltarParaLista lojaId={lojaId} />
      <h1 style={{ margin: "4px 0 24px" }}>Nova OS</h1>
      <FormularioNovaOs lojaId={lojaId} modelos={modelos} cliente={cliente && { id: cliente.id, nome: cliente.nome, telefone: cliente.telefone }} />
    </>
  );
}
