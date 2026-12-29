"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { Caixa } from "@/modules/caixa";
import type { FormaPagamento } from "@/modules/caixa/regras";
import { centavos, escreverReais, lerReais } from "@/modules/dinheiro";
import { acaoFecharCaixa } from "./acoes";
import { escreverDiferenca } from "./diferenca";
import { NOMES_DAS_FORMAS, VALOR_INVALIDO } from "./nomes";

export function FecharCaixa({ lojaId, caixaId, formas }: { lojaId: string; caixaId: string; formas: Caixa["formas"] }) {
  const [contado, setContado] = useState<Record<FormaPagamento, string> | null>(null);
  const [conferir, setConferir] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const { gravando, aviso, setAviso, gravar } = useGravacao();
  const router = useRouter();

  function comecar() {
    // Sem movimento não há o que contar; o resto a pessoa confere e digita.
    const inicial = (forma: FormaPagamento) => (formas.find((f) => f.forma === forma)?.esperado === 0 ? "0,00" : "");
    setAviso("");
    setConferir(false);
    setContado({
      dinheiro: inicial("dinheiro"),
      pix: inicial("pix"),
      cartao_debito: inicial("cartao_debito"),
      cartao_credito: inicial("cartao_credito"),
      link_pagamento: inicial("link_pagamento"),
    });
  }
  function voltar() {
    setContado(null);
    area.current?.focus();
  }

  return (
    <div ref={area} tabIndex={-1}>
      {!contado ? (
        <button className="botao" onClick={comecar}>Fechar caixa</button>
      ) : (
        <form
          ref={formulario}
          className="corrigir pilha"
          noValidate
          onKeyDown={(e) => { if (e.key === "Escape" && !gravando) voltar(); }}
          onSubmit={(e) => {
            e.preventDefault();
            const errado = formas.findIndex((f) => lerReais(contado[f.forma]) === null);
            setConferir(errado !== -1);
            if (errado !== -1) {
              formulario.current?.querySelectorAll("input")[errado]?.focus();
              return;
            }
            gravar(() => acaoFecharCaixa(lojaId, contado), () => { router.push(`/loja/${lojaId}/caixa/${caixaId}`); });
          }}
        >
          <h2>Fechar caixa</h2>
          <p>Conte a gaveta e confira a maquininha e o banco. Digite o que encontrou, mesmo que não bata.</p>
          {formas.map(({ forma, esperado }, i) => {
            const lido = lerReais(contado[forma]);
            return (
              <Campo
                key={forma}
                rotulo={`${NOMES_DAS_FORMAS[forma]} (R$)`}
                erro={conferir && lido === null ? VALOR_INVALIDO : ""}
                dica={`Pelo sistema: ${escreverReais(esperado)}.${lido === null ? "" : ` ${escreverDiferenca(centavos(lido - esperado))}.`}`}
              >
                {(a) => <input {...a} autoFocus={i === 0} value={contado[forma]} inputMode="decimal" placeholder="0,00" autoComplete="off" onChange={(e) => { setContado({ ...contado, [forma]: e.target.value }); }} />}
              </Campo>
            );
          })}
          <p>Caixa fechado não reabre. Uma diferença fica registrada.</p>
          <p role="alert" className="erro">{aviso}</p>
          <div className="botoes">
            <button className="botao principal" disabled={gravando}>{gravando ? "Fechando…" : "Confirmar fechamento"}</button>
            <button type="button" className="botao" disabled={gravando} onClick={voltar}>Voltar</button>
          </div>
        </form>
      )}
    </div>
  );
}
