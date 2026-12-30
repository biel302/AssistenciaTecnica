"use client";
import { escreverMomentoCurto } from "@/app/_ui/datas";
import Link from "next/link";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { Lancamento } from "@/modules/caixa";
import { escreverReais } from "@/modules/dinheiro";
import { acaoEstornar } from "./acoes";
import { NOMES_DAS_FORMAS, TIPOS_DE_LANCAMENTO } from "./nomes";

/** Lançamentos do mais novo para o mais antigo. Estornar exige um caixa aberto. */
export function Movimento({
  lojaId,
  lancamentos,
  podeEstornar,
  comLinkDaOs = true,
}: {
  lojaId: string;
  lancamentos: Lancamento[];
  podeEstornar: boolean;
  comLinkDaOs?: boolean;
}) {
  const [estornando, setEstornando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const { gravando, aviso, setAviso, gravar } = useGravacao();
  const lista = useRef<HTMLUListElement>(null);
  function fechar() {
    setEstornando(null);
    lista.current?.focus();
  }
  return (
    <>
      <ul className="movimento" ref={lista} tabIndex={-1}>
        {lancamentos.map((l) => (
          <li key={l.id}>
            <div className="linha">
              <div>
                <strong>{TIPOS_DE_LANCAMENTO[l.tipo]}</strong>:{" "}
                {!comLinkDaOs || l.osNumero === null ? (
                  l.motivo
                ) : l.tipo === "entrada" ? (
                  <Link href={`/loja/${lojaId}/os/${l.osNumero}`}>{l.motivo}</Link>
                ) : (
                  <>{l.motivo} (<Link href={`/loja/${lojaId}/os/${l.osNumero}`}>OS {l.osNumero}</Link>)</>
                )}
                <div className="nota">
                  {escreverMomentoCurto(l.em)}, {NOMES_DAS_FORMAS[l.forma]}
                  {l.por && `, ${l.por}`}
                </div>
              </div>
              <div className="valor">
                <span className={l.estornado ? "anulado" : l.valor < 0 ? "saiu" : undefined}>{escreverReais(l.valor)}</span>
                {l.estornado && <div className="nota">Estornado</div>}
              </div>
              {podeEstornar && (l.tipo === "entrada" || l.tipo === "saida") && !l.estornado && estornando !== l.id && (
                <button
                  className="botao pequeno liso"
                  aria-label={`Estornar ${l.motivo}, ${escreverReais(l.valor)}`}
                  disabled={gravando}
                  onClick={() => {
                    setAviso("");
                    setMotivo("");
                    setEstornando(l.id);
                  }}
                >
                  Estornar
                </button>
              )}
            </div>
            {estornando === l.id && !l.estornado && (
              <form
                className="confirmar"
                onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}
                onSubmit={(e) => {
                  e.preventDefault();
                  gravar(() => acaoEstornar({ lojaId, lancamentoId: l.id, motivo }), fechar);
                }}
              >
                <p>
                  Entra no caixa de agora um lançamento contrário, de {escreverReais(l.valor).replace("-", "")} em{" "}
                  {NOMES_DAS_FORMAS[l.forma].toLowerCase()}. Os dois ficam registrados.
                </p>
                <Campo rotulo="Por que está estornando?">
                  {(a) => <input {...a} autoFocus required maxLength={200} autoComplete="off" value={motivo} onChange={(e) => { setMotivo(e.target.value); }} />}
                </Campo>
                <div className="botoes">
                  <button className="botao principal" disabled={gravando || !motivo.trim()}>{gravando ? "Salvando…" : "Confirmar estorno"}</button>
                  <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
      <p role="alert" className="erro">{aviso}</p>
    </>
  );
}
