import type { Metadata } from "next";
import Link from "next/link";
import { Ajuda, Aviso } from "@/app/_ui/bloco";
import { Espera } from "@/app/_ui/espera";
import { Icone } from "@/app/_ui/icone";
import { escreverReais } from "@/modules/dinheiro";
import { escreverTelefone } from "@/modules/telefone";
import { posso } from "@/modules/acesso";
import { contarOs, listarOs } from "@/modules/ordem-servico";
import { DIAS_PARA_DEMORAR, ehFiltro, FILTROS, type SituacaoOs } from "@/modules/ordem-servico/regras";
import { CampoDeBusca } from "../campo-de-busca";
import { Filtros } from "./filtros";
import { emDias, SITUACOES, tempoNaLoja } from "./nomes";
import { LembrarLista } from "./voltar-para-lista";
import { Situacao, textoDaGarantia, textoDoPrazo } from "./situacao";

export const metadata: Metadata = { title: "Ordens de serviço" };

const MAXIMO_DE_PAGINAS = 20;

export default async function Lista({ params, searchParams }: PageProps<"/loja/[lojaId]/os">) {
  const { lojaId } = await params;
  const pedido = await searchParams;
  const busca = typeof pedido.busca === "string" ? pedido.busca.slice(0, 100) : "";
  // Quem procura um número quer achar a OS mesmo que o aparelho já tenha saído.
  const atende = await posso(lojaId, "atender");
  const escolhido = ehFiltro(pedido.filtro) && (atende || pedido.filtro !== "a-receber") ? pedido.filtro : null;
  const filtro = escolhido ?? (busca ? "todas" : "na-loja");
  const paginas = Math.min(Math.max(Math.trunc(Number(pedido.paginas)) || 1, 1), MAXIMO_DE_PAGINAS);
  const [{ ordens, total }, { contagem, aReceber }] = await Promise.all([
    listarOs(lojaId, { filtro, busca, paginas }),
    contarOs(lojaId),
  ]);
  const endereco = (query: Record<string, string>) =>
    ({ pathname: `/loja/${lojaId}/os`, query: { ...(busca ? { busca } : {}), ...query } }) as const;

  return (
    <>
      <div className="cabeca">
        <h1>Ordens de serviço</h1>
        {atende && (
          <Link className="botao principal" href={`/loja/${lojaId}/os/nova`}>
            <Icone nome="mais" />
            Nova OS
            <Espera />
          </Link>
        )}
      </div>
      <CampoDeBusca inicial={busca} filtro={escolhido} exemplo="Número, cliente, telefone ou aparelho" />
      <LembrarLista lojaId={lojaId} busca={busca} filtro={escolhido} />
      <Filtros lojaId={lojaId} busca={busca} ativo={filtro} contagem={contagem} comDinheiro={atende} />
      <p role="status" className="so-leitor">
        {total === 1 ? "1 OS encontrada" : `${total} OS encontradas`}
      </p>
      {filtro === "a-receber" && contagem["a-receber"] > 0 && (
        <Aviso tom="atencao">
          <strong>{escreverReais(aReceber)}</strong> a receber de aparelhos já entregues. Os mais antigos primeiro.
        </Aviso>
      )}
      {filtro === "prazo-vencido" && total > 0 && (
        <Aviso tom="alerta"><strong>O dia prometido já passou.</strong> {atende && "Avise o cliente e, dentro da OS, corrija o prazo. "}O mais atrasado vem primeiro.</Aviso>
      )}
      {filtro === "demorando" && total > 0 && (
        <Aviso tom="atencao"><strong>Há mais de {DIAS_PARA_DEMORAR} dias na loja.</strong> A garantia só começa na entrega. O que chegou antes vem primeiro.</Aviso>
      )}
      {ordens.length === 0 ? (
        <div className="vazio">
          {contagem.todas === 0 && !atende ? (
            <p>Nenhuma OS ainda. Quando o atendimento abrir a primeira, ela aparece aqui.</p>
          ) : contagem.todas === 0 ? (
            <>
              <p>Nenhuma OS ainda. A primeira leva menos de um minuto.</p>
              <Link className="botao principal" href={`/loja/${lojaId}/os/nova`}>Abrir a primeira OS</Link>
            </>
          ) : (
            <>
              <p>
                {filtro === "a-receber" && !busca
                  ? "Nenhuma OS entregue tem valor a receber."
                  : `${busca ? `Nada encontrado para “${busca}” no filtro` : "Nenhuma OS no filtro"} “${FILTROS[filtro].nome}”.`}
              </p>
              <Link className="botao" href={busca && filtro !== "todas" ? endereco({ filtro: "todas" }) : `/loja/${lojaId}/os`}>
                {busca && filtro !== "todas" ? "Procurar em todas" : "Ver aparelhos na loja"}
              </Link>
            </>
          )}
        </div>
      ) : (
        <table className="tabela lista bloco" role="table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" style={{ width: 92 }}>OS</th>
              <th role="columnheader">Cliente</th>
              <th role="columnheader">Aparelho</th>
              <th role="columnheader" style={{ width: 224 }}>Situação</th>
              <th role="columnheader" style={{ width: 124 }}>Na loja</th>
              <th role="columnheader" style={{ width: 168 }}>Garantia</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {ordens.map((os) => {
              const demorando = os.naLoja && os.diasNaLoja > DIAS_PARA_DEMORAR;
              const garantia = textoDaGarantia(os);
              const prazo = textoDoPrazo(os);
              return (
                <tr key={os.id} role="row">
                  <th role="rowheader">
                    <Link href={`/loja/${lojaId}/os/${os.numero}`} prefetch={false}>
                      <span className="so-leitor">Abrir OS </span>
                      {os.numero}
                      <Espera />
                    </Link>
                  </th>
                  <td role="cell" className="c-cliente">
                    <strong>{os.clienteNome}</strong>
                    <div className="nota telefone">{os.clienteTelefone && escreverTelefone(os.clienteTelefone)}</div>
                  </td>
                  <td role="cell" className="c-aparelho">
                    {os.modelo}
                    <div className="nota relato">{os.relato}</div>
                  </td>
                  <td role="cell" className="c-situacao">
                    <Situacao situacao={os.situacao} />
                    {os.falta !== null && <div className="demorando">Falta {escreverReais(os.falta)}</div>}
                  </td>
                  <td role="cell" className="c-dias">
                    <div className={demorando ? "demorando" : undefined}>
                      {os.naLoja ? (os.diasNaLoja === 0 ? "Chegou hoje" : emDias(os.diasNaLoja)) : "Já saiu"}
                      {demorando && <div>demorando</div>}
                    </div>
                    {prazo && <div className={prazo.atrasado ? "demorando" : "nota"}>{prazo.texto}</div>}
                    {!os.naLoja && <div className="nota">{tempoNaLoja(os.diasNaLoja)}</div>}
                  </td>
                  <td role="cell" className="c-garantia">
                    <span className="so-cartao">Garantia: </span>
                    {garantia.principal}
                    <div className="nota">{garantia.nota}</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <Ajuda titulo="O que significa cada situação">
        <dl className="legenda">
          {(Object.keys(SITUACOES) as SituacaoOs[]).map((s) => (
            <div key={s}><dt><Situacao situacao={s} /></dt><dd>{SITUACOES[s].significado}</dd></div>
          ))}
        </dl>
      </Ajuda>
      {ordens.length < total && (
        <div className="mais">
          {paginas < MAXIMO_DE_PAGINAS && (
            <Link className="botao" href={endereco({ filtro, paginas: `${paginas + 1}` })} scroll={false} replace>
              Mostrar mais
              <Espera />
            </Link>
          )}
          <span className="nota">
            Mostrando {ordens.length} de {total}. Use a busca para achar uma OS antiga.
          </span>
        </div>
      )}
    </>
  );
}
