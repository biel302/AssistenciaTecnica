import type { Metadata } from "next";
import { FormularioDeEntrada } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default function Entrar() {
  return (
    <main className="entrada">
      <h1>Assistência Técnica</h1>
      <FormularioDeEntrada />
      <p className="nota" style={{ marginTop: 24 }}>
        Esqueceu a senha? Peça um link de senha nova ao dono da loja. Se você é o dono, peça a quem liberou o sistema.
      </p>
    </main>
  );
}
