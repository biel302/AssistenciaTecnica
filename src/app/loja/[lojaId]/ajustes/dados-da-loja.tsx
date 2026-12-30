"use client";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { pontuarDocumento } from "@/modules/documento";
import { type DadosDaLoja, faltamNaLoja } from "@/modules/loja/regras";
import { escreverTelefone } from "@/modules/telefone";
import { acaoSalvarLoja, type TextosDaLoja } from "./acoes";

/** O cabeçalho dos papéis. Também aparece ao lado deles: o papel muda assim que salva. */
export function EditarLoja({ lojaId, atual, avisar = true }: { lojaId: string; atual: DadosDaLoja; avisar?: boolean }) {
  const faltam = faltamNaLoja(atual);
  const [textos, setTextos] = useState<TextosDaLoja | null>(null);
  const { gravando, aviso, erroDe, setAviso, gravar } = useGravacao();
  const area = useRef<HTMLDivElement>(null);
  function fechar() {
    setAviso("");
    setTextos(null);
    area.current?.focus();
  }
  const campo = (nome: keyof TextosDaLoja) => ({
    value: textos?.[nome] ?? "",
    onChange: (e: { target: { value: string } }) => { if (textos) setTextos({ ...textos, [nome]: e.target.value }); },
  });
  return (
    <div ref={area} tabIndex={-1} className="editar-loja">
      {!textos ? (
        <>
          {avisar && faltam.length > 0 && <span>Falta no cabeçalho da loja: {faltam.join(", ")}.</span>}
          <button className="botao pequeno" onClick={() => { setTextos(escrever(atual)); }}>
            {faltam.length > 0 ? "Completar dados da loja" : "Editar dados da loja"}
          </button>
        </>
      ) : (
        <form
          className="corrigir pilha"
          onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}
          onSubmit={(e) => {
            e.preventDefault();
            gravar(() => acaoSalvarLoja(lojaId, textos), fechar);
          }}
        >
          <Campo rotulo="Nome da loja" erro={erroDe("nome_vazio")}>{(a) => <input {...a} autoFocus maxLength={80} {...campo("nome")} />}</Campo>
          <Campo rotulo="CNPJ ou CPF" erro={erroDe("documento_invalido")}>{(a) => <input {...a} maxLength={20} autoComplete="off" {...campo("documento")} />}</Campo>
          <Campo rotulo="Telefone da loja com DDD" erro={erroDe("telefone_invalido")}>{(a) => <input {...a} type="tel" maxLength={20} {...campo("telefone")} />}</Campo>
          <Campo rotulo="Endereço">{(a) => <input {...a} maxLength={200} {...campo("endereco")} />}</Campo>
          <p className="nota">Vale para todos os papéis da loja, inclusive ao reimprimir OS antigas.</p>
          <p role="alert" className="erro">{aviso}</p>
          <div className="botoes">
            <button className="botao principal" disabled={gravando}>{gravando ? "Salvando…" : "Salvar"}</button>
            <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
          </div>
        </form>
      )}
    </div>
  );
}

function escrever(loja: DadosDaLoja): TextosDaLoja {
  return {
    nome: loja.nome,
    documento: loja.documento ? pontuarDocumento(loja.documento) : "",
    telefone: loja.telefone ? escreverTelefone(loja.telefone) : "",
    endereco: loja.endereco ?? "",
  };
}
