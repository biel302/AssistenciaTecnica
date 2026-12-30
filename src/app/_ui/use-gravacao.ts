"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Resultado } from "@/modules/avisos";

/** Do botão usado para fora: ele e as áreas em volta que aceitam foco. */
function lugaresDoFoco(): HTMLElement[] {
  const lugares: HTMLElement[] = [];
  let lugar = document.activeElement;
  while (lugar instanceof HTMLElement && lugar !== document.body) {
    lugares.push(lugar);
    lugar = lugar.parentElement?.closest("[tabindex='-1']") ?? null;
  }
  return lugares;
}

function devolverFoco(lugares: HTMLElement[]) {
  if (document.activeElement === document.body) lugares.find((l) => l.isConnected)?.focus({ preventScroll: true });
}

/**
 * Uma gravação por vez, com o aviso do que deu errado e o foco do teclado no lugar.
 * Quem fecha o formulário ao gravar escolhe o foco em `depois`; nos outros casos ele vai
 * para o campo recusado ou volta para o botão, ou para a área em volta se o botão sumiu.
 */
export function useGravacao() {
  const [gravando, iniciar] = useTransition();
  const [recusa, setRecusa] = useState({ codigo: "", aviso: "" });
  const lugares = useRef<HTMLElement[]>([]);

  // O botão desativado durante a gravação perde o foco, que cairia no topo da página.
  useEffect(() => {
    if (gravando) return;
    const recusado = lugares.current[0]?.closest("form")?.querySelector<HTMLElement>("[aria-invalid]");
    if (recusado) recusado.focus();
    else devolverFoco(lugares.current);
  }, [gravando]);
  // Gravou e o formulário inteiro saiu da tela, como ao abrir o caixa.
  useEffect(() => () => {
    const ultimos = lugares.current;
    requestAnimationFrame(() => { devolverFoco(ultimos); });
  }, []);

  function gravar(acao: () => Promise<Resultado>, depois?: () => void, recusada?: () => void) {
    if (gravando) return;
    setRecusa({ codigo: "", aviso: "" });
    lugares.current = lugaresDoFoco();
    iniciar(async () => {
      try {
        const resultado = await acao();
        if (resultado.ok) depois?.();
        else {
          setRecusa(resultado);
          recusada?.();
        }
      } catch {
        setRecusa({ codigo: "rede", aviso: "Sem resposta do servidor. Recarregue a página para ver se foi salvo." });
      }
    });
  }
  return {
    gravando,
    aviso: recusa.aviso,
    /** O aviso, se a recusa for uma destas: para mostrar junto do campo que a causou. */
    erroDe: (...codigos: string[]) => (codigos.includes(recusa.codigo) ? recusa.aviso : ""),
    setAviso: (aviso: string) => { setRecusa({ codigo: "", aviso }); },
    gravar,
  };
}
