"use client";
import { useEffect, useRef, useState } from "react";
import { Campo } from "./campo";

export type LinkNovo = { token: string } & (
  | { tipo: "equipe"; loja: string; papel: string }
  | { tipo: "loja_nova" }
  | { tipo: "senha"; pessoa: string }
);

function textos(link: LinkNovo): { recado: string; aviso: string } {
  switch (link.tipo) {
    case "equipe":
      return { recado: `Este é o seu convite para a equipe da ${link.loja}, como ${link.papel}:`, aviso: `Vale por 7 dias, para uma pessoa. Quem usar entra como ${link.papel}.` };
    case "loja_nova":
      return { recado: "Cadastre a sua loja no sistema por aqui:", aviso: "Vale por 7 dias, para uma loja. Quem usar vira o dono dela." };
    case "senha":
      return {
        recado: `${link.pessoa}, crie a sua senha nova por aqui:`,
        aviso: `Vale por 24 horas. Quem abrir entra na conta de ${link.pessoa}: confirme com a pessoa e envie só para ela.`,
      };
  }
}

/** O link recém-criado, para enviar agora: depois de sair da tela ele não aparece de novo. */
export function LinkGerado({ link, aoFechar }: { link: LinkNovo; aoFechar: () => void }) {
  const { recado, aviso } = textos(link);
  const [copiado, setCopiado] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => { area.current?.focus(); }, [link.token]);
  const endereco = `${window.location.origin}${link.tipo === "senha" ? "/nova-senha" : "/convite"}#${link.token}`;
  return (
    <div ref={area} tabIndex={-1} role="group" aria-label="Link criado" className="corrigir pilha">
      <Campo rotulo="Link criado" dica={`${aviso} Envie agora: ele não aparece de novo. Se perder, crie outro.`}>
        {(a) => <input {...a} readOnly value={endereco} onFocus={(e) => { e.target.select(); }} />}
      </Campo>
      <div className="botoes">
        <a className="botao principal" href={`https://wa.me/?text=${encodeURIComponent(`${recado} ${endereco}`)}`} target="_blank" rel="noreferrer">
          Enviar no WhatsApp
        </a>
        <button
          type="button"
          className="botao"
          onClick={() => {
            navigator.clipboard.writeText(endereco).then(
              () => { setCopiado(true); },
              // Sem permissão para copiar: deixa o link selecionado.
              () => { area.current?.querySelector("input")?.focus(); },
            );
          }}
        >
          Copiar
        </button>
        <button type="button" className="botao liso" onClick={aoFechar}>Já enviei</button>
        <span role="status">{copiado && "Copiado."}</span>
      </div>
    </div>
  );
}
