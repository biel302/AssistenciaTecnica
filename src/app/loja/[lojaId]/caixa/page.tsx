import { diaDoMomento, escreverMomento, hoje } from "@/app/_ui/datas";
import type { Metadata } from "next";
import Link from "next/link";
import { souDono } from "@/modules/acesso";
import { lerCaixa, listarCaixasFechados } from "@/modules/caixa";
import { escreverReais } from "@/modules/dinheiro";
import { AbrirCaixa } from "./abrir";
import { escreverResultado } from "./diferenca";
import { FecharCaixa } from "./fechar";
import { Lancar } from "./lancar";
import { Movimento } from "./movimento";
import { NOMES_DAS_FORMAS } from "./nomes";

export const metadata: Metadata = { title: "Caixa" };

export default async function PaginaDoCaixa({ params }: PageProps<"/loja/[lojaId]/caixa">) {
  const { lojaId } = await params;
  const [caixa, anteriores, dono] = await Promise.all([lerCaixa(lojaId, "aberto"), listarCaixasFechados(lojaId), souDono(lojaId)]);
  const dinheiro = caixa?.formas.find((f) => f.forma === "dinheiro");
  return (
    <>
      <h1>Caixa</h1>
      {!caixa && (
        <>
          <p style={{ marginTop: 6 }}>O caixa está fechado. Abra para receber e lançar.</p>
          <AbrirCaixa lojaId={lojaId} dica={await dicaDoFundo(lojaId, anteriores[0]?.id)} />
        </>
      )}
      {caixa && dinheiro && (
        <>
          <section aria-label="Saldo" className="painel saldo">
            <dl>
              <div className="dinheiro"><dt>Dinheiro na gaveta</dt><dd>{escreverReais(dinheiro.esperado)}</dd></div>
              {caixa.formas.filter((f) => f !== dinheiro).map((f) => (
                <div key={f.forma}><dt>{NOMES_DAS_FORMAS[f.forma]}</dt><dd>{escreverReais(f.esperado)}</dd></div>
              ))}
            </dl>
            <p className="nota">
              Aberto em {escreverMomento(caixa.abertoEm)}{caixa.abertoPor && ` por ${caixa.abertoPor}`}.
            </p>
            {diaDoMomento(caixa.abertoEm) !== hoje() && (
              <p className="demorando">Este caixa é de outro dia. Feche e abra um novo para não misturar os dias.</p>
            )}
            <FecharCaixa lojaId={lojaId} caixaId={caixa.id} formas={caixa.formas} />
          </section>
          <div className="colunas" style={{ marginTop: 32 }}>
            <div className="metade"><Lancar lojaId={lojaId} /></div>
            <section className="metade">
              <h2>Operações deste caixa</h2>
              {caixa.lancamentos.length === 0 && <p className="nota" style={{ marginTop: 8 }}>Nada lançado ainda.</p>}
              <Movimento lojaId={lojaId} lancamentos={caixa.lancamentos} podeEstornar={dono} />
            </section>
          </div>
        </>
      )}
      {anteriores.length > 0 && (
        <section style={{ marginTop: 40, maxWidth: 720 }}>
          <h2>Últimos fechamentos</h2>
          <ul className="movimento">
            {anteriores.map((c) => (
              <li key={c.id}>
                <div className="linha">
                  <div>
                    <Link href={`/loja/${lojaId}/caixa/${c.id}`}>Caixa de {escreverMomento(c.abertoEm)}</Link>
                    <div className="nota">
                      Fechado em {c.fechadoEm && escreverMomento(c.fechadoEm)}{c.fechadoPor && ` por ${c.fechadoPor}`}
                    </div>
                  </div>
                  {c.diferenca !== null && (
                    <div className={c.confere ? "valor" : "valor demorando"}>{escreverResultado({ diferenca: c.diferenca, confere: c.confere })}</div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

async function dicaDoFundo(lojaId: string, ultimoId: string | undefined): Promise<string> {
  const ultimo = ultimoId === undefined ? null : await lerCaixa(lojaId, { id: ultimoId });
  const contado = ultimo?.formas.find((f) => f.forma === "dinheiro")?.contado;
  return contado == null
    ? "Conte o troco que está na gaveta. Se não houver, digite 0."
    : `No último fechamento foram contados ${escreverReais(contado)} em dinheiro.`;
}
