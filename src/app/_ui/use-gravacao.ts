"use client";
import { useState, useTransition } from "react";
import type { Resultado } from "@/modules/avisos";

/** Uma gravação por vez, com o aviso do que deu errado. */
export function useGravacao() {
  const [gravando, iniciar] = useTransition();
  const [aviso, setAviso] = useState("");

  function gravar(acao: () => Promise<Resultado>, depois?: () => void, recusada?: () => void) {
    if (gravando) return;
    setAviso("");
    iniciar(async () => {
      try {
        const resultado = await acao();
        if (resultado.ok) depois?.();
        else {
          setAviso(resultado.aviso);
          recusada?.();
        }
      } catch {
        setAviso("Sem resposta do servidor. Recarregue a página para ver se foi salvo.");
      }
    });
  }
  return { gravando, aviso, setAviso, gravar };
}
