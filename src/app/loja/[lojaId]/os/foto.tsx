"use client";
import Image from "next/image";
import { useState } from "react";

/**
 * Cada leitura da OS gera outro link para a mesma foto. O primeiro é mantido, senão a
 * foto seria baixada de novo a cada toque no checklist. Use a foto como `key`.
 *
 * Sem o otimizador do Next: a miniatura já chega pequena, e o link é privado e vence.
 */
export function Foto({ endereco, numero }: { endereco: string; numero: number }) {
  const [primeiro] = useState(endereco);
  return <Image unoptimized src={primeiro} alt={`Foto ${numero} do aparelho`} width={160} height={160} />;
}
