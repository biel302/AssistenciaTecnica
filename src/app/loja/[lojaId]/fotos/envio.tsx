"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { descartarFotos, tentarDeNovo, useFilaDeFotos } from "./fila";

/** Fica no layout da loja: mostra o envio, e a falha, em qualquer tela. */
export function EnvioDeFotos() {
  const { fila, falharam, aviso, gravadas, total } = useFilaDeFotos();
  const router = useRouter();
  const area = useRef<HTMLDivElement>(null);
  const [atual] = fila;
  const pendente = fila.length + falharam.length > 0;

  // Só com tudo enviado: se a rede cair durante a atualização, o Next recarrega a página
  // e as fotos que ainda estão na fila se perdem.
  useEffect(() => { if (gravadas > 0 && !pendente) router.refresh(); }, [gravadas, pendente, router]);
  useEffect(() => {
    if (!pendente) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", avisar);
    return () => { window.removeEventListener("beforeunload", avisar); };
  }, [pendente]);

  const gravadasDaLeva = total - fila.length - falharam.length;
  const numeros = [...new Set(falharam.map((f) => f.numero))].join(", ");
  return (
    <div ref={area} tabIndex={-1} className="envio">
      <p role="status">
        {atual && `Enviando foto ${total - fila.length + 1} de ${total} da OS ${atual.numero}…`}
      </p>
      <div role="alert">
        {falharam.length > 0 && !atual && (
          <div className="falhou">
            <span>
              {falharam.length === 1 ? "1 foto não foi enviada" : `${falharam.length} fotos não foram enviadas`} (OS{" "}
              {numeros}). {aviso}
              {gravadasDaLeva === 1 && " A outra já está gravada."}
              {gravadasDaLeva > 1 && ` As outras ${gravadasDaLeva} já estão gravadas.`}
            </span>
            <span className="botoes">
              <button
                className="botao pequeno"
                onClick={() => {
                  tentarDeNovo();
                  area.current?.focus();
                }}
              >
                Enviar de novo
              </button>
              <button
                className="botao pequeno liso"
                onClick={() => {
                  if (!window.confirm("Descartar as fotos que não foram enviadas? Elas não ficam na OS.")) return;
                  descartarFotos();
                  area.current?.focus();
                }}
              >
                Descartar
              </button>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
