import { escreverDia, escreverMomento } from "@/app/_ui/datas";
import { escreverReais } from "@/modules/dinheiro";
import { escreverDocumento } from "@/modules/documento";
import type { DadosDaLoja } from "@/modules/loja/regras";
import type { OsCompleta } from "@/modules/ordem-servico";
import type { Momento } from "@/modules/ordem-servico/regras";
import { escreverTelefone } from "@/modules/telefone";
import { RESULTADOS, TIPOS } from "../../nomes";
import { PAPEIS, type Papel } from "./papeis";

/** O papel como sai da impressora. A senha do aparelho não entra em nenhum deles. */
export function Folha({
  papel,
  os,
  loja,
}: {
  papel: Papel;
  os: OsCompleta;
  loja: DadosDaLoja;
}) {
  const contato = [
    loja.documento && escreverDocumento(loja.documento),
    loja.telefone && escreverTelefone(loja.telefone),
    loja.endereco,
  ].filter(Boolean);
  return (
    <article className="papel" aria-label={PAPEIS[papel]}>
      <header>
        <div>
          <p className="nome-da-loja">{loja.nome}</p>
          {contato.length > 0 && <p className="contato">{contato.map((c) => <span key={c}>{c}</span>)}</p>}
        </div>
        <p className="numero">OS {os.numero}</p>
      </header>
      <h2>{PAPEIS[papel]}</h2>
      <Identificacao papel={papel} os={os} />
      {papel === "checklist-de-entrada" && (
        <>
          <Testes os={os} momento="entrada" />
          <p>Deixei na loja o aparelho e os acessórios descritos acima e conferi os testes deste papel.</p>
          <Assinaturas />
        </>
      )}
      {papel === "checklist-de-saida" && (
        <>
          <Testes os={os} momento="saida" />
          <p>Recebi da loja o aparelho e os acessórios descritos acima e conferi os testes deste papel.</p>
          <Assinaturas />
        </>
      )}
      {papel === "garantia" && os.garantia && (
        <>
          <Servicos os={os} comValor={false} />
          <p>
            A loja garante as peças e os serviços desta OS, a contar da entrega do aparelho,{" "}
            <strong>até {escreverDia(os.garantia.ate)}</strong>.
          </p>
          <p>Se o problema voltar nesse prazo, traga o aparelho e este papel. A garantia não cobre defeito em outra parte do aparelho nem dano causado depois da entrega, como queda ou contato com líquido.</p>
          <p>Esta garantia não diminui os direitos do Código de Defesa do Consumidor.</p>
          <Assinaturas />
        </>
      )}
      {papel === "venda" && (
        <>
          <Servicos os={os} comValor />
          {os.pagamento && (
            <p>
              Recebido até agora: <strong>{escreverReais(os.pagamento.recebido)}</strong>.
              {os.pagamento.falta > 0 && <> Falta pagar: <strong>{escreverReais(os.pagamento.falta)}</strong>.</>}
            </p>
          )}
          <p>Este papel não é nota fiscal.</p>
        </>
      )}
      <p className="emissao">Impresso em {escreverMomento(new Date().toISOString())}</p>
    </article>
  );
}

function Identificacao({ papel, os }: { papel: Papel; os: OsCompleta }) {
  const entrada = papel === "checklist-de-entrada";
  const dados: [string, string | null][] = [
    ["Cliente", os.clienteNome],
    ["Telefone", os.clienteTelefone && escreverTelefone(os.clienteTelefone)],
    ["Aparelho", `${os.modelo} (${TIPOS[os.tipoAparelho].toLowerCase()})`],
    ["IMEI ou número de série", os.numeroSerie],
    ["Entrada na loja", escreverMomento(os.abertaEm)],
    ["Saída da loja", entrada ? null : os.retiradoEm && escreverMomento(os.retiradoEm)],
    ["Prazo combinado", entrada && os.prazo ? escreverDia(os.prazo.dia) : null],
    ["Acessórios", papel.startsWith("checklist") ? (os.acessorios ?? "Nenhum") : null],
    ["Relato do cliente", os.relato],
  ];
  return (
    <dl>
      {dados.map(([nome, valor]) => valor && (
        <div key={nome} className={nome === "Relato do cliente" ? "inteiro" : undefined}>
          <dt>{nome}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Testes({ os, momento }: { os: OsCompleta; momento: Momento }) {
  const testes = os.checklist.filter((t) => t.momento === momento);
  const naEntrada = new Map(os.checklist.filter((t) => t.momento === "entrada").map((t) => [t.item, t.resultado]));
  return (
    <section>
      <h3>{momento === "entrada" ? "Testes na entrada" : "Testes: na entrada → na saída"}</h3>
      <ul className="testes">
        {testes.map(({ item, resultado }) => (
          <li key={item}>
            <span>{item}</span>
            <span>
              {momento === "saida" && `${RESULTADOS[naEntrada.get(item) ?? "nao_testado"].nome} → `}
              <span className={resultado}>{RESULTADOS[resultado].nome}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Servicos({ os, comValor }: { os: OsCompleta; comValor: boolean }) {
  if (os.itens.length === 0) return null;
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Peças e serviços</th>
          {comValor && <th scope="col" className="valor">Valor</th>}
        </tr>
      </thead>
      <tbody>
        {os.itens.map((i) => (
          <tr key={i.id}>
            <td>{i.descricao} ({i.tipo === "peca" ? "peça" : "serviço"})</td>
            {comValor && <td className="valor">{escreverReais(i.valor)}</td>}
          </tr>
        ))}
      </tbody>
      {comValor && (
        <tfoot>
          <tr><th scope="row">Total</th><td className="valor">{escreverReais(os.total)}</td></tr>
        </tfoot>
      )}
    </table>
  );
}

function Assinaturas() {
  return (
    <div className="assinaturas">
      <p>Assinatura do cliente</p>
      <p>Assinatura da loja</p>
    </div>
  );
}
