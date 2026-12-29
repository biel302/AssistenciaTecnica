"use client";
import { useRef, useState, useTransition } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { acaoCorrigirOs, acaoLerSenha } from "../acoes";
import { DICA_DA_SENHA } from "../nomes";

/** A senha não vem com a página: só é lida quando a pessoa pede para ver. */
export function SenhaDoAparelho({ os, temSenha }: { os: { lojaId: string; osId: string }; temSenha: boolean }) {
  const [visivel, setVisivel] = useState<string | null>(null);
  const [nova, setNova] = useState<string | null>(null);
  const [lendo, iniciar] = useTransition();
  const { gravando, aviso, setAviso, gravar } = useGravacao();
  const area = useRef<HTMLDivElement>(null);

  function mostrar() {
    setAviso("");
    iniciar(async () => {
      try {
        const lida = await acaoLerSenha(os);
        if (!lida.ok) setAviso(lida.aviso);
        else if (lida.valor === null) setAviso("Esta senha já foi apagada.");
        else setVisivel(lida.valor);
      } catch {
        setAviso("Sem resposta do servidor. Confira a internet e tente de novo.");
      }
    });
  }

  function fechar() {
    setNova(null);
    setVisivel(null);
    area.current?.focus();
  }

  return (
    <div ref={area} tabIndex={-1}>
      {nova === null ? (
        <div className="senha">
          <span>{!temSenha ? "Não informada" : (visivel ?? "••••")}</span>
          {temSenha && (
            <button className="botao pequeno" disabled={lendo} onClick={visivel === null ? mostrar : () => { setVisivel(null); }}>
              {visivel === null ? "Mostrar senha" : "Esconder senha"}
            </button>
          )}
          <button className="botao pequeno liso" onClick={() => { setAviso(""); setNova(""); }}>
            {temSenha ? "Trocar senha" : "Informar senha"}
          </button>
        </div>
      ) : (
        <form
          onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}
          onSubmit={(e) => {
            e.preventDefault();
            gravar(() => acaoCorrigirOs(os, { senha: nova }), fechar);
          }}
        >
          <Campo rotulo="Nova senha" dica={DICA_DA_SENHA}>
            {(a) => <input {...a} autoFocus value={nova} maxLength={100} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => { setNova(e.target.value); }} />}
          </Campo>
          <div className="botoes" style={{ marginTop: 8 }}>
            <button className="botao pequeno principal" disabled={gravando || !nova.trim()}>{gravando ? "Salvando…" : "Salvar senha"}</button>
            {temSenha && (
              <button type="button" className="botao pequeno" disabled={gravando} onClick={() => { gravar(() => acaoCorrigirOs(os, { senha: "" }), fechar); }}>
                Apagar senha
              </button>
            )}
            <button type="button" className="botao pequeno" disabled={gravando} onClick={fechar}>Voltar</button>
          </div>
        </form>
      )}
      <p role="alert" className="erro">{aviso}</p>
    </div>
  );
}
