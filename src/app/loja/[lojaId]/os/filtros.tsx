"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Espera } from "@/app/_ui/espera";
import { type Filtro, FILTROS } from "@/modules/ordem-servico/regras";

export function Filtros({
  lojaId,
  busca,
  ativo,
  contagem,
}: {
  lojaId: string;
  busca: string;
  ativo: Filtro;
  contagem: Record<Filtro, number>;
}) {
  const faixa = useRef<HTMLElement>(null);
  // No celular a faixa rola: o filtro ativo precisa estar à vista.
  useEffect(() => {
    const botao = faixa.current?.querySelector<HTMLElement>("[aria-current=true]");
    if (faixa.current && botao) faixa.current.scrollLeft = botao.offsetLeft - 16;
  }, [ativo]);

  return (
    <nav className="filtros" aria-label="Filtrar por situação" ref={faixa}>
      {(Object.keys(FILTROS) as Filtro[]).map((f) => (
        <Link
          key={f}
          className="botao"
          aria-current={f === ativo}
          href={{
            pathname: `/loja/${lojaId}/os`,
            query: { ...(busca ? { busca } : {}), ...(f === "na-loja" && !busca ? {} : { filtro: f }) },
          }}
          replace
        >
          {FILTROS[f].nome}
          {busca === "" && <span className="total">{contagem[f]}</span>}
          <Espera />
        </Link>
      ))}
    </nav>
  );
}
