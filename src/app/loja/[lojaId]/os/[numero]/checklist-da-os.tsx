"use client";
import { useOptimistic, useState, useTransition } from "react";
import type { Momento, ResultadoTeste } from "@/modules/ordem-servico/regras";
import { acaoRegistrarTeste } from "../acoes";
import { Checklist, testados } from "../checklist";

interface Teste {
  momento: Momento;
  item: string;
  resultado: ResultadoTeste;
}

export function ChecklistDaOs({
  os,
  testes,
  entradaAberta,
  naLoja,
}: {
  os: { lojaId: string; osId: string };
  testes: Teste[];
  entradaAberta: boolean;
  naLoja: boolean;
}) {
  const [momento, setMomento] = useState<Momento>("entrada");
  const [aviso, setAviso] = useState("");
  const [, iniciar] = useTransition();
  const [atuais, marcar] = useOptimistic(testes, (lista, novo: Teste) =>
    lista.map((t) => (t.momento === novo.momento && t.item === novo.item ? novo : t)),
  );
  const pode = naLoja && (momento === "saida" || entradaAberta);
  const visiveis = atuais.filter((t) => t.momento === momento);

  function testar(item: string, resultado: ResultadoTeste) {
    setAviso("");
    iniciar(async () => {
      const teste = { momento, item, resultado };
      marcar(teste);
      try {
        const gravado = await acaoRegistrarTeste(os, teste);
        if (!gravado.ok) setAviso(gravado.aviso);
      } catch {
        setAviso(`Sem resposta do servidor. “${item}” não foi salvo.`);
      }
    });
  }

  return (
    <section>
      <div className="cabeca">
        <h2>Checklist</h2>
        <div role="group" aria-label="Momento do checklist" className="botoes">
          {(["entrada", "saida"] as const).map((m) => (
            <button key={m} className="botao" aria-pressed={m === momento} onClick={() => { setMomento(m); }}>
              {m === "entrada" ? "Entrada" : "Saída"}
            </button>
          ))}
        </div>
      </div>
      <p className="nota" style={{ margin: "8px 0" }}>
        {testados(visiveis)}.{" "}
        {pode
          ? "Cada toque é salvo na hora."
          : naLoja
            ? "Travado: é o estado do aparelho quando o cliente o deixou."
            : "Travado: o aparelho já saiu da loja."}
      </p>
      <Checklist testes={visiveis} aoTestar={pode ? testar : undefined} />
      <div role="alert" className="aviso-fixo">{aviso && <p className="erro">{aviso}</p>}</div>
    </section>
  );
}
