"use client";
import { unstable_rethrow } from "next/navigation";
import { useState } from "react";
import { Icone } from "@/app/_ui/icone";
import { acaoSair } from "@/app/entrar/acoes";
import { descartarFotos, fotosPorEnviar } from "./fotos/fila";

/** No menu, ou como botão comum em Ajustes: no celular estreito o menu não tem lugar para ele. */
export function Sair({ comum = false }: { comum?: boolean }) {
  const [aviso, setAviso] = useState("");
  async function sair() {
    setAviso("");
    try {
      await acaoSair();
    } catch (erro) {
      try {
        unstable_rethrow(erro);
      } catch (redirecionamento) {
        // Só agora se sabe que saiu. O rascunho da Nova OS tem dados do cliente.
        descartarFotos();
        sessionStorage.clear();
        throw redirecionamento;
      }
      setAviso("Você ainda não saiu: sem resposta do servidor. Tente de novo.");
    }
  }
  return (
    <form
      action={sair}
      onSubmit={(e) => {
        const faltam = fotosPorEnviar();
        if (faltam > 0 && !window.confirm(`Ainda há ${faltam} foto(s) por enviar. Sair agora descarta essas fotos.`)) e.preventDefault();
      }}
    >
      <button className={comum ? "botao" : "secundario"}>
        <Icone nome="sair" tamanho={comum ? 18 : 20} />
        <span>Sair</span>
      </button>
      <p role="alert" className="erro">{aviso}</p>
    </form>
  );
}
