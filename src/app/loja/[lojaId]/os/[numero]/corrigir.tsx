"use client";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { acaoCorrigirOs } from "../acoes";

interface Dados {
  modelo: string;
  relato: string;
  clienteNome: string;
  clienteTelefone: string;
  numeroSerie: string;
  acessorios: string;
  prazo: string;
}

export function Corrigir({ os, atual, comCliente }: { os: { lojaId: string; osId: string }; atual: Dados; comCliente: boolean }) {
  // Só o que a pessoa mudou é enviado: o resto pode ter sido corrigido em outra tela.
  const [mudou, setMudou] = useState<Partial<Dados> | null>(null);
  const jaAbriu = useRef(false);
  const { gravando, aviso, erroDe, setAviso, gravar } = useGravacao();
  const fechar = () => {
    setAviso("");
    setMudou(null);
  };
  if (!mudou) {
    return (
      <button
        className="botao pequeno"
        style={{ marginTop: 12 }}
        ref={(botao) => {
          if (botao && jaAbriu.current) {
            jaAbriu.current = false;
            botao.focus();
          }
        }}
        onClick={() => { setMudou({}); }}
      >
        Corrigir dados
      </button>
    );
  }
  const campo = (nome: keyof Dados) => ({
    value: mudou[nome] ?? atual[nome],
    onChange: (e: { target: { value: string } }) => { setMudou({ ...mudou, [nome]: e.target.value }); },
  });
  return (
    <form
      className="corrigir pilha"
      ref={(formulario) => { if (formulario) jaAbriu.current = true; }}
      onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}
      onSubmit={(e) => {
        e.preventDefault();
        gravar(() => acaoCorrigirOs(os, mudou), fechar);
      }}
    >
      <Campo rotulo="Marca e modelo">{(a) => <input {...a} autoFocus maxLength={120} {...campo("modelo")} />}</Campo>
      <Campo rotulo="IMEI ou número de série">{(a) => <input {...a} maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} {...campo("numeroSerie")} />}</Campo>
      <Campo rotulo="Relato do cliente">{(a) => <textarea {...a} rows={3} maxLength={2000} {...campo("relato")} />}</Campo>
      <Campo rotulo="Acessórios deixados">{(a) => <input {...a} maxLength={500} autoComplete="off" {...campo("acessorios")} />}</Campo>
      <Campo rotulo="Prazo combinado">{(a) => <input {...a} type="date" {...campo("prazo")} />}</Campo>
      {comCliente && (
        <>
          <Campo rotulo="Nome do cliente">{(a) => <input {...a} maxLength={120} {...campo("clienteNome")} />}</Campo>
          <Campo rotulo="Telefone com DDD" erro={erroDe("telefone_invalido")}>{(a) => <input {...a} type="tel" maxLength={20} {...campo("clienteTelefone")} />}</Campo>
        </>
      )}
      <p className="nota">
        O valor anterior fica no histórico.{comCliente && " Nome e telefone mudam também nas outras OS deste cliente que estão na loja."}
      </p>
      <p role="alert" className="erro">{aviso}</p>
      <div className="botoes">
        <button className="botao principal" disabled={gravando || Object.keys(mudou).length === 0}>
          {gravando ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
      </div>
    </form>
  );
}
