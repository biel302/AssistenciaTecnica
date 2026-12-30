"use client";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { type Centavos, escreverReais } from "@/modules/dinheiro";
import { acaoBaixarSaldo } from "../acoes";

export function BaixarSaldo({ os, falta }: { os: { lojaId: string; osId: string }; falta: Centavos }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const { gravando, aviso, gravar } = useGravacao();
  const area = useRef<HTMLDivElement>(null);
  const fechar = () => {
    setAberto(false);
    area.current?.focus();
  };
  if (!aberto) {
    return <div ref={area} tabIndex={-1}><button className="botao pequeno liso voltar" style={{ marginTop: 8 }} onClick={() => { setAberto(true); }}>Não vou receber este valor</button></div>;
  }
  return (
    <div ref={area} tabIndex={-1}><form
      className="corrigir pilha"
      onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}
      onSubmit={(e) => {
        e.preventDefault();
        gravar(() => acaoBaixarSaldo(os, motivo), fechar);
      }}
    >
      <p>
        Os {escreverReais(falta)} saem de “A receber” e não podem mais ser cobrados por aqui. Nada entra no caixa. Não dá para desfazer.
      </p>
      <Campo rotulo="Motivo">
        {(a) => <input {...a} autoFocus required maxLength={200} autoComplete="off" placeholder="Desconto combinado, cliente não pagou" value={motivo} onChange={(e) => { setMotivo(e.target.value); }} />}
      </Campo>
      <p role="alert" className="erro">{aviso}</p>
      <div className="botoes">
        <button className="botao principal" disabled={gravando || !motivo.trim()}>{gravando ? "Salvando…" : "Dar baixa"}</button>
        <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
      </div>
    </form></div>
  );
}
