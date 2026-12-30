import { escreverMomento } from "@/app/_ui/datas";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Espera } from "@/app/_ui/espera";
import { Icone } from "@/app/_ui/icone";
import { posso } from "@/modules/acesso";
import { lerCaixa, temCaixaAberto } from "@/modules/caixa";
import { centavos, escreverReais } from "@/modules/dinheiro";
import { escreverDiferenca, escreverResultado } from "../diferenca";
import { Movimento } from "../movimento";
import { NOMES_DAS_FORMAS } from "../nomes";
import { exigir } from "../../exigir";

export const metadata: Metadata = { title: "Fechamento de caixa" };

export default async function CaixaFechado({ params }: PageProps<"/loja/[lojaId]/caixa/[caixaId]">) {
  const { lojaId, caixaId } = await params;
  await exigir(lojaId, "caixa");
  if (!/^[\da-f-]{36}$/.test(caixaId)) notFound();
  const [caixa, aberto, estorna] = await Promise.all([lerCaixa(lojaId, { id: caixaId }), temCaixaAberto(lojaId), posso(lojaId, "estornar")]);
  if (!caixa) notFound();
  return (
    <>
      <Link href={`/loja/${lojaId}/caixa`} className="botao liso voltar"><Icone nome="voltar" />Caixa<Espera /></Link>
      <h1 style={{ marginTop: 4 }}>Caixa de {escreverMomento(caixa.abertoEm)}</h1>
      <p style={{ marginTop: 6 }}>
        {caixa.fechadoEm
          ? `Fechado em ${escreverMomento(caixa.fechadoEm)}${caixa.fechadoPor ? ` por ${caixa.fechadoPor}` : ""}.`
          : "Ainda aberto."}
        {caixa.diferenca !== null && <> <strong className={caixa.confere ? undefined : "demorando"}>{escreverResultado({ diferenca: caixa.diferenca, confere: caixa.confere })}.</strong></>}
      </p>
      <section className="bloco">
        <h2>Conferência</h2>
        <table className="tabela conferencia">
          <thead>
            <tr><th scope="col">Forma</th><th scope="col">Pelo sistema</th><th scope="col">Contado</th><th scope="col" className="diferenca">Diferença</th></tr>
          </thead>
          <tbody>
            {caixa.formas.map(({ forma, esperado, contado }) => {
              const diferenca = contado === null ? "" : escreverDiferenca(centavos(contado - esperado));
              const cor = contado === null || contado === esperado ? "" : "demorando";
              return (
                <tr key={forma}>
                  <th scope="row">
                    {NOMES_DAS_FORMAS[forma]}
                    <div className={`tipo-junto ${cor}`}>{diferenca}</div>
                  </th>
                  <td>{escreverReais(esperado)}</td>
                  <td>{contado === null ? "" : escreverReais(contado)}</td>
                  <td className={`diferenca ${cor}`}>{diferenca}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="bloco">
        <h2>Operações</h2>
        {estorna && !aberto && <p className="nota">Para estornar algo daqui, abra o caixa: o estorno entra no caixa do dia.</p>}
        <Movimento lojaId={lojaId} lancamentos={caixa.lancamentos} podeEstornar={aberto && estorna} />
      </section>
    </>
  );
}
