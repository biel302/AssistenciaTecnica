import { type ReactNode, useId } from "react";

/** Rótulo, campo e o erro dele, ligados para o leitor de tela. */
export function Campo({
  rotulo,
  erro = "",
  children,
}: {
  rotulo: string;
  erro?: string | undefined;
  children: (atributos: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      {children(erro ? { id, "aria-invalid": true, "aria-describedby": `${id}-erro` } : { id })}
      {erro && <p id={`${id}-erro`} className="erro">{erro}</p>}
    </div>
  );
}
