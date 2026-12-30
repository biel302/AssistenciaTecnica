import { escreverDia } from "@/app/_ui/datas";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icone } from "@/app/_ui/icone";
import { posso } from "@/modules/acesso";
import { lerLancamentosDaOs, temCaixaAberto } from "@/modules/caixa";
import { escreverTelefone } from "@/modules/telefone";
import { lerOs, type OsCompleta } from "@/modules/ordem-servico";
import { emDias, PROXIMO_PASSO, PROXIMO_PASSO_DO_TECNICO, SITUACOES, tempoNaLoja, TIPOS } from "../nomes";
import { textoDaGarantia, textoDoPrazo } from "../situacao";
import { VoltarParaLista } from "../voltar-para-lista";
import { ChecklistDaOs } from "./checklist-da-os";
import { Corrigir } from "./corrigir";
import { FotosDaOs } from "./fotos-da-os";
import { Historico } from "./historico";
import { Itens } from "./itens";
import { papelDoMomento } from "./imprimir/papeis";
import { Notas } from "./notas";
import { Receber } from "./receber";
import { SenhaDoAparelho } from "./senha";
import { MudarSituacao } from "./mudar-situacao";

export async function generateMetadata({ params }: PageProps<"/loja/[lojaId]/os/[numero]">): Promise<Metadata> {
  return { title: `OS ${(await params).numero}` };
}

/** Mensagem pronta para a situação; a pessoa revisa no WhatsApp antes de enviar. */
function linkDoWhatsApp(os: OsCompleta): string | null {
  if (!os.clienteTelefone) return null;
  const recado =
    os.situacao === "pronta"
      ? "está pronto para retirada"
      : os.situacao === "aguardando_aprovacao"
        ? "já tem orçamento, aguardando a sua aprovação"
        : `está na situação: ${SITUACOES[os.situacao].nome.toLowerCase()}`;
  const texto = `Olá, ${os.clienteNome}! Seu aparelho ${os.modelo} (OS ${os.numero}) ${recado}.`;
  return `https://wa.me/55${os.clienteTelefone}?text=${encodeURIComponent(texto)}`;
}

export default async function Detalhe({ params, searchParams }: PageProps<"/loja/[lojaId]/os/[numero]">) {
  const { lojaId, numero: texto } = await params;
  const { aberta } = await searchParams;
  const numero = /^\d{1,9}$/.test(texto) ? Number(texto) : null;
  const os = numero === null ? null : await lerOs(lojaId, numero);
  if (!os) notFound();

  const alvo = { lojaId, osId: os.id };
  const [lancamentos, caixaAberto, atende, podeEstornar] = await Promise.all([
    lerLancamentosDaOs(alvo), temCaixaAberto(lojaId), posso(lojaId, "atender"), posso(lojaId, "estornar"),
  ]);
  const garantia = textoDaGarantia(os);
  const prazo = textoDoPrazo(os);
  const whatsapp = atende ? linkDoWhatsApp(os) : null;
  const semTeste = (momento: "entrada" | "saida") =>
    os.checklist.every((t) => t.momento !== momento || t.resultado === "nao_testado");

  return (
    <>
      <VoltarParaLista lojaId={lojaId} />
      {aberta !== undefined && os.situacao === "aberta" && (
        <p role="status" className="aberta-agora">
          OS {os.numero} aberta. {" "}
          <Link href={`/loja/${lojaId}/os/${os.numero}/imprimir/checklist-de-entrada`}>Imprimir o checklist de entrada</Link>
        </p>
      )}
      <div className="cabeca" style={{ marginTop: 4 }}>
        <div>
          <h1>OS {os.numero}: {os.modelo}</h1>
          <p style={{ marginTop: 6 }}>
            {atende ? <Link href={`/loja/${lojaId}/clientes/${os.clienteId}`}>{os.clienteNome}</Link> : os.clienteNome}
            {os.clienteTelefone && `, ${escreverTelefone(os.clienteTelefone)}`}
            <span className="nota"> · {TIPOS[os.tipoAparelho]}</span>
          </p>
        </div>
        <div className="botoes">
          {atende && <Link className="botao" href={`/loja/${lojaId}/os/${os.numero}/imprimir/${papelDoMomento(os)}`}>Imprimir</Link>}
          {whatsapp && (
            <a className="botao" href={whatsapp} target="_blank" rel="noreferrer">Avisar no WhatsApp</a>
          )}
        </div>
      </div>

      <section aria-label="Situação" className={`painel s-${os.situacao}`}>
        <div className="resumo">
          <div className="nome">
            <Icone nome={SITUACOES[os.situacao].icone} tamanho={24} />
            {SITUACOES[os.situacao].nome}
          </div>
          <div>
            {os.naLoja ? (
              os.diasNaLoja === 0 ? <strong>Chegou hoje</strong> : <><strong>{emDias(os.diasNaLoja)}</strong> na loja</>
            ) : (
              <>Já saiu, <strong>{tempoNaLoja(os.diasNaLoja)}</strong></>
            )}
          </div>
          <div>
            Garantia: <strong>{garantia.principal}</strong> {garantia.nota}
          </div>
          {prazo && <div className={prazo.atrasado ? "demorando" : undefined}>{prazo.texto}</div>}
        </div>
        {os.naLoja && os.situacao !== "entregue" && <p className="proximo"><Icone nome="dica" /><span>{(atende ? PROXIMO_PASSO : PROXIMO_PASSO_DO_TECNICO)[os.situacao]}</span></p>}
        <MudarSituacao
          os={alvo}
          situacao={os.situacao}
          naLoja={os.naLoja}
          proximas={os.proximas.filter((p) => atende || p.para !== "entregue")}
          podeRetirar={atende && os.podeRetirarSemConserto}
          semTeste={{ entrada: semTeste("entrada"), saida: semTeste("saida") }}
          total={os.total}
          falta={os.pagamento?.falta ?? null}
          acessorios={os.acessorios}
        />
      </section>

      <div className="colunas em-blocos">
        <div className="larga em-blocos">
          <section>
            <h2>Relato do cliente</h2>
            <p className="texto">{os.relato}</p>
            <dl className="dados">
              <div><dt>IMEI ou número de série</dt><dd>{os.numeroSerie ?? "Não informado"}</dd></div>
              <div><dt>Acessórios deixados</dt><dd>{os.acessorios ?? "Nenhum anotado"}</dd></div>
              <div><dt>Prazo combinado</dt><dd>{os.prazo ? escreverDia(os.prazo.dia) : "Não combinado"}</dd></div>
              {os.naLoja && <div><dt>Senha do aparelho</dt><dd><SenhaDoAparelho os={alvo} temSenha={os.temSenha} /></dd></div>}
            </dl>
            {os.naLoja && (
              <Corrigir
                os={alvo}
                comCliente={atende}
                atual={{
                  modelo: os.modelo,
                  relato: os.relato,
                  clienteNome: os.clienteNome,
                  clienteTelefone: os.clienteTelefone ? escreverTelefone(os.clienteTelefone) : "",
                  numeroSerie: os.numeroSerie ?? "",
                  acessorios: os.acessorios ?? "",
                  prazo: os.prazo?.dia ?? "",
                }}
              />
            )}
          </section>
          <Itens os={alvo} itens={os.itens} total={os.total} podeMudar={os.naLoja} />
          {os.pagamento && (
            <Receber os={alvo} total={os.total} {...os.pagamento} lancamentos={lancamentos} caixaAberto={caixaAberto} podeEstornar={podeEstornar} entregue={os.situacao === "entregue"} />
          )}
          {atende && (os.notas.length > 0 || os.total > 0) && <Notas os={alvo} notas={os.notas} />}
          <FotosDaOs os={{ ...alvo, numero: os.numero }} fotos={os.fotos} podeEnviar={os.naLoja} />
          <ChecklistDaOs os={alvo} testes={os.checklist} entradaAberta={os.situacao === "aberta"} naLoja={os.naLoja} />
        </div>
        <section className="estreita">
          <h2>Histórico</h2>
          <Historico eventos={os.historico} />
        </section>
      </div>
    </>
  );
}
