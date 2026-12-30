"use client";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { acaoCorrigirCliente, type TextosDoCliente } from "../acoes";

export function CorrigirCliente({ lojaId, clienteId, atual }: { lojaId: string; clienteId: string; atual: TextosDoCliente }) {
  // Só o que a pessoa mudou é enviado: o resto pode ter sido corrigido em outra tela.
  const [mudou, setMudou] = useState<Partial<TextosDoCliente> | null>(null);
  const { gravando, aviso, erroDe, setAviso, gravar } = useGravacao();
  const area = useRef<HTMLDivElement>(null);
  const fechar = () => {
    setAviso("");
    setMudou(null);
    area.current?.focus();
  };
  const campo = (nome: keyof TextosDoCliente) => ({
    value: mudou?.[nome] ?? atual[nome],
    onChange: (e: { target: { value: string } }) => { setMudou({ ...mudou, [nome]: e.target.value }); },
  });
  return (
    <div ref={area} tabIndex={-1} style={{ marginTop: 16, outline: "none" }}>
      {!mudou ? (
        <button className="botao pequeno" onClick={() => { setMudou({}); }}>Corrigir cadastro</button>
      ) : (
        <form
          className="corrigir pilha"
          onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}
          onSubmit={(e) => {
            e.preventDefault();
            gravar(() => acaoCorrigirCliente(lojaId, clienteId, mudou), fechar);
          }}
        >
          <Campo rotulo="Nome" erro={erroDe("nome_vazio")}>{(a) => <input {...a} autoFocus maxLength={120} autoComplete="off" {...campo("nome")} />}</Campo>
          <Campo rotulo="Telefone com DDD" erro={erroDe("telefone_invalido")}>{(a) => <input {...a} type="tel" maxLength={20} autoComplete="off" {...campo("telefone")} />}</Campo>
          <Campo rotulo="CPF ou CNPJ" erro={erroDe("documento_invalido", "documento_de_outro_cliente")}>{(a) => <input {...a} maxLength={20} autoComplete="off" {...campo("documento")} />}</Campo>
          <Campo rotulo="E-mail" erro={erroDe("email_invalido")}>{(a) => <input {...a} type="email" maxLength={200} autoComplete="off" {...campo("email")} />}</Campo>
          <p className="nota">O valor anterior fica no histórico das OS dele. As OS já encerradas continuam com o nome da época.</p>
          <p role="alert" className="erro">{aviso}</p>
          <div className="botoes">
            <button className="botao principal" disabled={gravando || Object.keys(mudou).length === 0}>{gravando ? "Salvando…" : "Salvar"}</button>
            <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
          </div>
        </form>
      )}
    </div>
  );
}
