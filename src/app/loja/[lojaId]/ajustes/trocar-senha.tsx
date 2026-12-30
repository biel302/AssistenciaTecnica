"use client";
import { useRef, useState } from "react";
import { CampoDeSenha } from "@/app/_ui/campo-de-senha";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { acaoTrocarMinhaSenha } from "./acoes";

export function TrocarSenha() {
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [trocada, setTrocada] = useState(false);
  const { gravando, aviso, erroDe, setAviso, gravar } = useGravacao();
  const area = useRef<HTMLDivElement>(null);
  function fechar() {
    setAviso("");
    setAtual("");
    setNova("");
    setAberto(false);
    area.current?.focus();
  }
  return (
    <div ref={area} tabIndex={-1}>
      <p role="status">{trocada && "Senha trocada. Nos outros aparelhos, entre de novo com ela."}</p>
      {!aberto ? (
        <button className="botao" onClick={() => { setTrocada(false); setAberto(true); }}>Trocar minha senha</button>
      ) : (
        <form
          className="corrigir pilha"
          onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}
          onSubmit={(e) => {
            e.preventDefault();
            gravar(() => acaoTrocarMinhaSenha(atual, nova), () => {
              fechar();
              setTrocada(true);
            });
          }}
        >
          <CampoDeSenha rotulo="Senha atual" valor={atual} mudar={setAtual} erro={erroDe("senha_atual_errada")} focar />
          <CampoDeSenha rotulo="Senha nova" valor={nova} mudar={setNova} erro={erroDe("senha_curta", "senha_longa", "senha_fraca", "senha_repetida")} nova />
          <p role="alert" className="erro">{aviso}</p>
          <div className="botoes">
            <button className="botao principal" disabled={gravando}>{gravando ? "Salvando…" : "Trocar a senha"}</button>
            <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
          </div>
        </form>
      )}
    </div>
  );
}
