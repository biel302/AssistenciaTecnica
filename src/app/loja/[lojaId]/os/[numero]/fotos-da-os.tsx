"use client";
import { escreverMomentoCurto } from "@/app/_ui/datas";
import { useState, useTransition } from "react";
import type { FotoDaOs } from "@/modules/ordem-servico";
import { enviarFotos } from "../../fotos/fila";
import { EscolherFotos } from "../escolher-fotos";
import { Foto } from "../foto";
import { prepararFotos } from "../fotos";

export function FotosDaOs({
  os,
  fotos,
  podeEnviar,
}: {
  os: { lojaId: string; osId: string; numero: number };
  fotos: FotoDaOs[];
  podeEnviar: boolean;
}) {
  const [preparando, iniciar] = useTransition();
  const [aviso, setAviso] = useState("");

  function escolher(arquivos: File[]) {
    setAviso("");
    iniciar(async () => {
      const lidas = await prepararFotos(arquivos);
      setAviso(lidas.aviso);
      enviarFotos(os, lidas.prontas);
    });
  }

  return (
    <section>
      <h2>Fotos</h2>
      {fotos.length > 0 && (
        <ul className="fotos">
          {fotos.map((f, i) => (
            <li key={f.nome}>
              <a href={f.url} target="_blank" rel="noreferrer">
                <Foto endereco={f.mini} numero={i + 1} />
              </a>
              <span className="nota">{escreverMomentoCurto(f.em)}</span>
            </li>
          ))}
        </ul>
      )}
      {fotos.length === 0 && !podeEnviar && <p className="nota" style={{ marginTop: 8 }}>Nenhuma foto.</p>}
      {podeEnviar && (
        <div style={{ marginTop: 12 }}>
          <EscolherFotos ocupado={preparando} aoEscolher={escolher} />
        </div>
      )}
      <p role="alert" className="erro">{aviso}</p>
    </section>
  );
}
