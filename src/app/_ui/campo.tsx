import { type ReactNode, useId } from "react";

/** Rótulo, campo e o erro dele, ligados para o leitor de tela. */
export function Campo({
  rotulo,
  erro = "",
  dica = "",
  children,
}: {
  rotulo: string;
  erro?: string | undefined;
  dica?: string;
  children: (atributos: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      {children({
        id,
        ...(erro && { "aria-invalid": true }),
        ...((erro || dica) && { "aria-describedby": `${id}-${erro ? "erro" : "dica"}` }),
      })}
      {dica && !erro && <p id={`${id}-dica`} className="nota">{dica}</p>}
      {erro && <p id={`${id}-erro`} className="erro">{erro}</p>}
    </div>
  );
}
