"use client";
import Falhou from "./loja/[lojaId]/error";

/** As telas fora de uma loja. Dentro dela, o erro aparece ao lado do menu. */
export default function FalhouFora(props: { reset: () => void }) {
  return <main className="conteudo avulso"><Falhou {...props} /></main>;
}
