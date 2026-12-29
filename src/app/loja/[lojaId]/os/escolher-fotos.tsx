"use client";
import { Icone } from "@/app/_ui/icone";

export function EscolherFotos({
  aoEscolher,
  ocupado = false,
}: {
  aoEscolher: (arquivos: File[]) => void;
  ocupado?: boolean;
}) {
  return (
    <label className="botao foto-botao" aria-disabled={ocupado}>
      <Icone nome="camera" tamanho={22} />
      {ocupado ? "Enviando…" : "Tirar ou escolher fotos"}
      <input
        className="so-leitor"
        type="file"
        accept="image/*"
        multiple
        disabled={ocupado}
        onChange={(e) => {
          aoEscolher([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
    </label>
  );
}
