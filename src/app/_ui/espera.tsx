"use client";
import { useLinkStatus } from "next/link";

/** Dentro de um Link: mostra que o toque foi recebido quando a rede demora. */
export function Espera() {
  return <Girando ativo={useLinkStatus().pending} />;
}

export function Girando({ ativo }: { ativo: boolean }) {
  return <span className={ativo ? "girando ativo" : "girando"} aria-hidden="true" />;
}
