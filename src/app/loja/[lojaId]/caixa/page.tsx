import { diaDoMomento, escreverMomento, hoje } from "@/app/_ui/datas";
import type { Metadata } from "next";
import Link from "next/link";
import { Ajuda, Aviso } from "@/app/_ui/bloco";
import { posso } from "@/modules/acesso";
import { lerCaixa, listarCaixasFechados } from "@/modules/caixa";
import { escreverReais } from "@/modules/dinheiro";
import { exigir } from "../exigir";
import { AbrirCaixa } from "./abrir";
import { escreverResultado } from "./diferenca";
import { FecharCaixa } from "./fechar";
import { Lancar } from "./lancar";
import { Movimento } from "./movimento";
import { NOMES_DAS_FORMAS } from "./nomes";

export const metadata: Metadata = { title: "Caixa" };

export default async function PaginaDoCaixa({ params }: PageProps<"/loja/[lojaId]/caixa">) {
  const { lojaId } = await params;
  await exigir(lojaId, "caixa");
  const [caixa, anteriores, podeEstornar] = await Promise.all([lerCaixa(lojaId, "aberto"), listarCaixasFechados(lojaId), posso(lojaId, "estornar")]);
  const dinheiro = caixa?.formas.find((f) => f.forma === "dinheiro");
  return (
    <>
      <h1>Caixa</h1>
      {!caixa && (
        <>
          <Aviso tom="atencao"><strong>O caixa está fechado.</strong> Abra para receber e lançar.</Aviso>
          <section className="bloco">
            <h2>Abrir o caixa</h2>
            <AbrirCaixa lojaId={lojaId} dica={await dicaDoFundo(lojaId, anteriores[0]?.id)} />
          </section>
        </>
      )}
      {caixa && dinheiro && (
        <>
          {diaDoMomento(caixa.abertoEm) !== hoje() && (
            <Aviso tom="alerta"><strong>Este caixa é de outro dia.</strong> Feche e abra um novo para não misturar os dias.</Aviso>
          )}
          <section aria-label="Saldo" className="bloco saldo">
            <dl>
              <div className="dinheiro"><dt>Dinheiro na gaveta</dt><dd>{escreverReais(dinheiro.esperado)}</dd></div>
              {caixa.formas.filter((f) => f !== dinheiro).map((f) => (
                <div key={f.forma}><dt>{NOMES_DAS_FORMAS[f.forma]}</dt><dd>{escreverReais(f.esperado)}</dd></div>
              ))}
            </dl>
            <p className="nota">
              Aberto em {escreverMomento(caixa.abertoEm)}{caixa.abertoPor && ` por ${caixa.abertoPor}`}.
            </p>
            <FecharCaixa lojaId={lojaId} caixaId={caixa.id} formas={caixa.formas} />
          </section>
          <div className="colunas em-blocos">
            <div className="metade em-blocos"><Lancar lojaId={lojaId} /></div>
            <section className="metade bloco">
              <h2>Operações deste caixa</h2>
              {caixa.lancamentos.length === 0 && <p className="nota" style={{ marginTop: 8 }}>Nada lançado ainda.</p>}
              <Movimento lojaId={lojaId} lancamentos={caixa.lancamentos} podeEstornar={podeEstornar} />
            </section>
          </div>
        </>
      )}
      <Ajuda titulo="Como funciona o caixa">
        <p><strong>1. Abra</strong> no começo do dia, contando o troco da gaveta.</p>
        <p><strong>2. Receba dentro da OS.</strong> O valor entra aqui sozinho. Use “Lançar no caixa” só para o resto, como café ou compra de peça.</p>
        <p><strong>3. Feche</strong> no fim do dia: conte o dinheiro e compare com o sistema. A diferença fica registrada.</p>
        <p>Nenhum lançamento é apagado. Errou? O dono ou o gerente estorna, e os dois ficam no histórico.</p>
      </Ajuda>
      {anteriores.length > 0 && (
        <section className="bloco">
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
