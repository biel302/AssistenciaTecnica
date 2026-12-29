import type { Metadata } from "next";
import { lerModelosDeChecklist } from "@/modules/ordem-servico";
import { VoltarParaLista } from "../voltar-para-lista";
import { FormularioNovaOs } from "./formulario";

export const metadata: Metadata = { title: "Nova OS" };

export default async function Nova({ params }: PageProps<"/loja/[lojaId]/os/nova">) {
  const { lojaId } = await params;
  const modelos = await lerModelosDeChecklist();
  return (
    <>
      <VoltarParaLista lojaId={lojaId} />
      <h1 style={{ margin: "4px 0 24px" }}>Nova OS</h1>
      <FormularioNovaOs lojaId={lojaId} modelos={modelos} />
    </>
  );
}
