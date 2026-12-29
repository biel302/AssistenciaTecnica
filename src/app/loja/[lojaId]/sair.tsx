"use client";
import { Icone } from "@/app/_ui/icone";
import { acaoSair } from "@/app/entrar/acoes";
import { descartarFotos, fotosPorEnviar } from "./fotos/fila";

export function Sair() {
  return (
    <form
      action={acaoSair}
      onSubmit={(e) => {
        const faltam = fotosPorEnviar();
        if (faltam > 0 && !window.confirm(`Ainda há ${faltam} foto(s) por enviar. Sair agora descarta essas fotos.`)) {
          e.preventDefault();
          return;
        }
        descartarFotos();
        // O rascunho da Nova OS tem dados do cliente.
        sessionStorage.clear();
      }}
    >
      <button className="secundario">
        <Icone nome="sair" tamanho={20} />
        <span>Sair</span>
      </button>
    </form>
  );
}
