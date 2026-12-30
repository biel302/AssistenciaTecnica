"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Espera } from "@/app/_ui/espera";
import { Icone } from "@/app/_ui/icone";
import { type Filtro, FILTROS } from "@/modules/ordem-servico/regras";

/** Os que cobram uma ação só aparecem quando há o que mostrar. */
const ALERTAS: Partial<Record<Filtro, "alerta" | "atencao">> = { "prazo-vencido": "alerta", demorando: "atencao", "para-devolver": "atencao" };

export function Filtros({
  lojaId,
  busca,
  ativo,
  contagem,
  comDinheiro,
}: {
  lojaId: string;
  busca: string;
  ativo: Filtro;
  contagem: Record<Filtro, number>;
  /** Quem não vê pagamentos não tem o que filtrar neles. */
  comDinheiro: boolean;
}) {
  const faixa = useRef<HTMLElement>(null);
  // No celular a faixa rola: o filtro ativo precisa estar à vista.
  useEffect(() => {
    const botao = faixa.current?.querySelector<HTMLElement>("[aria-current=true]");
    if (faixa.current && botao) faixa.current.scrollLeft = botao.offsetLeft - 16;
  }, [ativo]);

  return (
    <nav className="filtros" aria-label="Filtrar por situação" ref={faixa}>
      {(Object.keys(FILTROS) as Filtro[]).filter((f) => comDinheiro || f !== "a-receber").filter((f) => !ALERTAS[f] || f === ativo || (busca === "" && contagem[f] > 0)).map((f) => (
        <Link
          key={f}
          className={`botao ${ALERTAS[f] ?? ""}`}
          aria-current={f === ativo}
          href={{
            pathname: `/loja/${lojaId}/os`,
            query: { ...(busca ? { busca } : {}), ...(f === "na-loja" && !busca ? {} : { filtro: f }) },
          }}
          replace
        >
          {ALERTAS[f] && <Icone nome="alerta" tamanho={16} />}
          {FILTROS[f].nome}
          {busca === "" && <span className="total">{contagem[f]}</span>}
          <Espera />
        </Link>
      ))}
    </nav>
  );
}
