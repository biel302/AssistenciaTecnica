"use client";
import { useEffect, useRef, useState } from "react";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { type Centavos, escreverReais } from "@/modules/dinheiro";
import type { SituacaoOs } from "@/modules/ordem-servico/regras";
import { acaoMudarSituacao, acaoRegistrarRetirada } from "../acoes";
import { nomeDaAcao, ordemDaAcao } from "../nomes";

type Destino = Exclude<SituacaoOs, "aberta">;
interface Passo {
  nome: string;
  para: Destino | "retirada";
  exigeMotivo: boolean;
  /** O que não tem volta avisa antes. */
  consequencia: string;
}

export function MudarSituacao({
  os,
  situacao,
  naLoja,
  proximas,
  podeRetirar,
  semTeste,
  total,
  falta,
  acessorios,
}: {
  os: { lojaId: string; osId: string };
  situacao: SituacaoOs;
  naLoja: boolean;
  proximas: { para: SituacaoOs; exigeMotivo: boolean }[];
  podeRetirar: boolean;
  semTeste: { entrada: boolean; saida: boolean };
  total: Centavos;
  /** Null para quem não vê pagamentos. */
  falta: Centavos | null;
  acessorios: string | null;
}) {
  const [pedido, setPedido] = useState<{ de: SituacaoOs; passo: Passo } | null>(null);
  const [motivo, setMotivo] = useState("");
  const { gravando, aviso, setAviso, gravar } = useGravacao();
  const area = useRef<HTMLDivElement>(null);
  const focarEm = useRef<string | null>(null);
  // Se outra pessoa mudou a OS, o pedido antigo perde o sentido, mas o aviso fica.
  const pendente = pedido?.de === situacao && naLoja ? pedido.passo : null;

  // Sem isto o foco cairia no topo da página a cada troca de botões.
  useEffect(() => {
    // Durante a gravação os botões estão desativados e não recebem foco.
    if (focarEm.current === null || pendente || gravando) return;
    const botoes = [...(area.current?.querySelectorAll("button") ?? [])];
    (botoes.find((b) => b.textContent === focarEm.current) ?? area.current)?.focus();
    focarEm.current = null;
  }, [pendente, situacao, naLoja, gravando]);

  const saida =
    (acessorios ? ` Devolva também: ${acessorios.replace(/\.$/, "")}.` : "") +
    (semTeste.saida ? " O checklist de saída está sem nenhum teste." : "");
  const cobranca =
    total === 0
      ? "Nenhuma peça ou serviço foi lançado."
      : falta !== null && falta > 0
        ? `Falta receber ${escreverReais(falta)}.`
        : "Já está pago.";
  const passos: Passo[] = proximas
    .filter((p): p is { para: Destino; exigeMotivo: boolean } => p.para !== "aberta")
    .sort((a, b) => ordemDaAcao(situacao, a.para) - ordemDaAcao(situacao, b.para))
    .map(({ para, exigeMotivo }) => ({
      nome: nomeDaAcao(situacao, para),
      para,
      exigeMotivo,
      consequencia:
        para === "entregue"
          ? `${cobranca} A garantia começa hoje e a OS não muda mais.${saida}`
          : para === "cancelada"
            ? "Cancelar não tem volta: para retomar o serviço será preciso abrir outra OS."
            : situacao === "aberta" && semTeste.entrada && !exigeMotivo
              ? "O checklist de entrada trava agora e está sem nenhum teste. Sem ele, a loja não tem como provar o estado em que o aparelho chegou."
              : "",
    }));
  if (podeRetirar) {
    passos.unshift({
      nome: "Cliente retirou o aparelho",
      para: "retirada",
      exigeMotivo: false,
      consequencia: `A retirada encerra a OS, que não muda mais.${saida}`,
    });
  }

  function fechar(passo: Passo) {
    focarEm.current = passo.nome;
    setPedido(null);
  }

  function fazer(passo: Passo) {
    // Antes de gravar: a tela já pode voltar com os botões novos.
    focarEm.current = passo.nome;
    gravar(
      () =>
        passo.para === "retirada"
          ? acaoRegistrarRetirada(os)
          : acaoMudarSituacao(os, passo.para, passo.exigeMotivo ? motivo.trim() : null),
      () => { fechar(passo); },
    );
  }

  return (
    <div ref={area} tabIndex={-1} className="acoes">
      {!naLoja && situacao !== "entregue" && <p className="encerrada">O aparelho já saiu da loja. Esta OS não muda mais.</p>}
      {!naLoja && situacao === "entregue" && (
        <p className="encerrada">
          {falta !== null && falta > 0 && <><strong className="demorando">Falta receber {escreverReais(falta)}.</strong> <a href="#pagamento">Ir para o pagamento</a><br /></>}
          {falta === null ? "O aparelho já saiu da loja. Esta OS não muda mais." : "O aparelho já saiu da loja. Só o pagamento e a nota fiscal ainda podem ser registrados."}
        </p>
      )}
      {pendente && (
        <form
          className="confirmar"
          onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(pendente); }}
          onSubmit={(e) => {
            e.preventDefault();
            fazer(pendente);
          }}
        >
          {pendente.consequencia && <p>{pendente.consequencia}</p>}
          {pendente.exigeMotivo && (
            <label className="campo">
              <span>Por quê? Isto fica no histórico da OS.</span>
              <textarea rows={2} required autoFocus maxLength={500} value={motivo} onChange={(e) => { setMotivo(e.target.value); }} />
            </label>
          )}
          <div className="botoes">
            <button className="botao principal" autoFocus={!pendente.exigeMotivo} disabled={gravando || (pendente.exigeMotivo && !motivo.trim())}>
              {gravando ? "Salvando…" : `Confirmar: ${pendente.nome}`}
            </button>
            <button type="button" className="botao" disabled={gravando} onClick={() => { fechar(pendente); }}>
              Voltar
            </button>
          </div>
        </form>
      )}
      {naLoja && !pendente && (
        <div className="botoes">
          {passos.map((passo, i) => (
            <button
              key={passo.para}
              className={i === 0 && !passo.exigeMotivo ? "botao principal" : "botao"}
              disabled={gravando}
              onClick={() => {
                setMotivo("");
                setAviso("");
                if (passo.exigeMotivo || passo.consequencia) setPedido({ de: situacao, passo });
                else fazer(passo);
              }}
            >
              {passo.nome}
            </button>
          ))}
        </div>
      )}
      <div role="alert">{aviso && <p className="erro">{aviso}</p>}</div>
    </div>
  );
}
