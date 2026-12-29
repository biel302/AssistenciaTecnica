import type { Metadata } from "next";
import { FormularioDeEntrada } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default function Entrar() {
  return (
    <main className="entrada">
      <h1>Assistência Técnica</h1>
      <FormularioDeEntrada />
    </main>
  );
}
