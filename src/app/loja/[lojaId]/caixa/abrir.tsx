"use client";
import { useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { acaoAbrirCaixa } from "./acoes";

export function AbrirCaixa({ lojaId, dica }: { lojaId: string; dica: string }) {
  const [fundo, setFundo] = useState("");
  const { gravando, aviso, gravar } = useGravacao();
  return (
    <form
      className="corrigir pilha"
      onSubmit={(e) => {
        e.preventDefault();
        gravar(() => acaoAbrirCaixa(lojaId, fundo));
      }}
    >
      <Campo rotulo="Dinheiro na gaveta agora (R$)" erro={aviso} dica={dica}>
        {(a) => <input {...a} required value={fundo} inputMode="decimal" placeholder="0,00" autoComplete="off" onChange={(e) => { setFundo(e.target.value); }} />}
      </Campo>
      <div><button className="botao principal" disabled={gravando}>{gravando ? "Abrindo…" : "Abrir caixa"}</button></div>
    </form>
  );
}
