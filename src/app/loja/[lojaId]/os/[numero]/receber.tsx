"use client";
import { escreverMomentoCurto } from "@/app/_ui/datas";
import Link from "next/link";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { Lancamento } from "@/modules/caixa";
import type { FormaPagamento } from "@/modules/caixa/regras";
import { type Centavos, escreverReais, lerReais } from "@/modules/dinheiro";
import type { Baixa } from "@/modules/ordem-servico";
import { acaoReceberOs } from "../../caixa/acoes";
import { EscolherForma } from "../../caixa/escolher-forma";
import { Movimento } from "../../caixa/movimento";
import { VALOR_INVALIDO } from "../../caixa/nomes";
import { BaixarSaldo } from "./baixar-saldo";

export function Receber({
  os,
  total,
  recebido,
  falta,
  lancamentos,
  baixas,
  caixaAberto,
  podeEstornar,
  entregue,
}: {
  os: { lojaId: string; osId: string };
  total: Centavos;
  recebido: Centavos;
  /** Negativo: recebeu mais do que o total de agora. */
  falta: Centavos;
  lancamentos: Lancamento[];
  baixas: Baixa[];
  caixaAberto: boolean;
  /** Também dá baixa. */
  podeEstornar: boolean;
  entregue: boolean;
}) {
  const [forma, setForma] = useState<FormaPagamento>("pix");
  // Null: acompanha o que falta. Só vira texto quando a pessoa digita outro valor.
  const [digitado, setDigitado] = useState<string | null>(null);
  const [conferir, setConferir] = useState(false);
  const campoValor = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLElement>(null);
  // Só muda quando o servidor responde: sem resposta, tentar de novo não recebe duas vezes.
  const id = useRef<string | null>(null);
  const { gravando, aviso, gravar } = useGravacao();
  const valor = digitado ?? escreverReais(falta).replace(/^R\$\s*/, "");
  const novoId = () => { id.current = null; };

  if (total === 0 && lancamentos.length === 0) return null;
  return (
    <section ref={area} tabIndex={-1} id="pagamento" aria-label="Pagamento">
      <h2>Pagamento</h2>
      <p style={{ marginTop: 8 }}>
        {falta === 0 ? (
          <strong>{baixas.length > 0 ? "Encerrado" : "Pago"}: {escreverReais(recebido)}</strong>
        ) : falta > 0 ? (
          <><strong>Falta receber {escreverReais(falta)}</strong>{recebido > 0 && `. Já recebido: ${escreverReais(recebido)}`}</>
        ) : (
          <strong className="demorando">
            Recebido a mais: {escreverReais(falta).replace("-", "")}. {podeEstornar ? "Estorne" : "Peça ao dono ou ao gerente para estornar"} o recebimento e receba o valor certo.
          </strong>
        )}
      </p>
      {falta > 0 && !caixaAberto && (
        <p style={{ marginTop: 8 }}>O caixa está fechado. <Link href={`/loja/${os.lojaId}/caixa`}>Abrir o caixa para receber</Link></p>
      )}
      {falta > 0 && caixaAberto && (
        <form
          className="novo-item receber"
          onSubmit={(e) => {
            e.preventDefault();
            const invalido = !lerReais(valor);
            setConferir(invalido);
            if (invalido) {
              campoValor.current?.focus();
              return;
            }
            const pedido = { id: (id.current ??= crypto.randomUUID()), ...os, forma, valor };
            gravar(
              () => acaoReceberOs(pedido),
              () => {
                novoId();
                setDigitado(null);
                area.current?.focus();
              },
              novoId,
            );
          }}
        >
          <EscolherForma valor={forma} mudar={setForma} />
          <Campo rotulo="Valor recebido (R$)" erro={conferir && !lerReais(valor) ? VALOR_INVALIDO : ""}>
            {(a) => <input {...a} ref={campoValor} value={valor} inputMode="decimal" autoComplete="off" onChange={(e) => { setDigitado(e.target.value); }} />}
          </Campo>
          <button className="botao principal" disabled={gravando}>{gravando ? "Salvando…" : "Receber"}</button>
        </form>
      )}
      <p role="alert" className="erro">{aviso}</p>
      {falta > 0 && entregue && podeEstornar && <BaixarSaldo os={os} falta={falta} />}
      {baixas.map((b) => (
        <p key={b.id} style={{ marginTop: 8 }}>
          Baixa de {escreverReais(b.valor)}: {b.motivo}
          <span className="nota"> {escreverMomentoCurto(b.em)}{b.por && `, ${b.por}`}</span>
        </p>
      ))}
      <Movimento lojaId={os.lojaId} lancamentos={lancamentos} podeEstornar={caixaAberto && podeEstornar} comLinkDaOs={false} />
    </section>
  );
}
