"use client";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { FormaPagamento } from "@/modules/caixa/regras";
import { lerReais } from "@/modules/dinheiro";
import { acaoLancar } from "./acoes";
import { EscolherForma } from "./escolher-forma";
import { VALOR_INVALIDO } from "./nomes";

export function Lancar({ lojaId }: { lojaId: string }) {
  const [tipo, setTipo] = useState<"entrada" | "saida">("saida");
  const [forma, setForma] = useState<FormaPagamento>("dinheiro");
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [conferir, setConferir] = useState(false);
  const campoValor = useRef<HTMLInputElement>(null);
  const campoMotivo = useRef<HTMLInputElement>(null);
  // Só muda quando o servidor responde: sem resposta, tentar de novo não lança duas vezes.
  const id = useRef<string | null>(null);
  const { gravando, aviso, gravar } = useGravacao();
  const novoId = () => { id.current = null; };

  return (
    <section>
      <h2>Lançar no caixa</h2>
      <div className="botoes" role="group" aria-label="Tipo de lançamento" style={{ marginTop: 10 }}>
        <button className="botao" aria-pressed={tipo === "saida"} onClick={() => { setTipo("saida"); }}>Saída</button>
        <button className="botao" aria-pressed={tipo === "entrada"} onClick={() => { setTipo("entrada"); }}>Entrada</button>
      </div>
      <form
        className="novo-item lancar"
        onSubmit={(e) => {
          e.preventDefault();
          const invalido = !motivo.trim() ? campoMotivo : !lerReais(valor) ? campoValor : null;
          setConferir(invalido !== null);
          if (invalido) {
            invalido.current?.focus();
            return;
          }
          const pedido = { id: (id.current ??= crypto.randomUUID()), lojaId, tipo, forma, valor, motivo };
          gravar(
            () => acaoLancar(pedido),
            () => {
              novoId();
              setValor("");
              setMotivo("");
              campoMotivo.current?.focus();
            },
            novoId,
          );
        }}
      >
        <Campo rotulo="Motivo" erro={conferir && !motivo.trim() ? "Informe o motivo." : ""}>
          {(a) => <input {...a} ref={campoMotivo} value={motivo} maxLength={200} autoComplete="off" placeholder={tipo === "saida" ? "Compra de peça, café, sangria" : "Venda de acessório, reforço"} onChange={(e) => { setMotivo(e.target.value); }} />}
        </Campo>
        <EscolherForma valor={forma} mudar={setForma} />
        <Campo rotulo="Valor (R$)" erro={conferir && !lerReais(valor) ? VALOR_INVALIDO : ""}>
          {(a) => <input {...a} ref={campoValor} value={valor} inputMode="decimal" placeholder="0,00" autoComplete="off" onChange={(e) => { setValor(e.target.value); }} />}
        </Campo>
        <button className="botao principal" disabled={gravando}>
          {gravando ? "Salvando…" : tipo === "saida" ? "Lançar saída" : "Lançar entrada"}
        </button>
      </form>
      <p role="alert" className="erro" style={{ marginTop: 6 }}>{aviso}</p>
      <p className="nota">Pagamento de conserto se recebe dentro da OS, para ela constar como paga.</p>
    </section>
  );
}
