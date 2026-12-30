"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CampoDeSenha } from "@/app/_ui/campo-de-senha";
import { useLink } from "@/app/_ui/por-link";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { acaoConferirLink, acaoTrocarSenhaPorLink } from "../convite/acoes";

export function CriarSenha() {
  const router = useRouter();
  const { token, conferencia } = useLink(acaoConferirLink);
  const { gravando, aviso, erroDe, gravar } = useGravacao();
  const [senha, setSenha] = useState("");
  const [trocada, setTrocada] = useState(false);

  if (trocada) return <p role="status">Senha trocada. Entrando…</p>;
  if (conferencia.estado === "conferindo") return <p role="status">Conferindo o link…</p>;
  if (conferencia.estado === "recusado") {
    return (
      <>
        <h1>Senha nova</h1>
        <p role="alert">{conferencia.aviso}</p>
        <p style={{ marginTop: 24 }}><Link className="botao" href="/">Ir para a entrada</Link></p>
      </>
    );
  }
  if (conferencia.link.finalidade !== "nova_senha") {
    return <p>Este link é um convite. <a href={`/convite#${token}`}>Usar o convite</a></p>;
  }
  return (
    <>
      <h1>Crie uma senha nova</h1>
      <p style={{ marginBottom: 20 }}>
        Para a conta de {conferencia.link.pessoa}. Os aparelhos em que ela está aberta vão pedir a senha nova.
      </p>
      <form
        className="pilha"
        onSubmit={(e) => {
          e.preventDefault();
          gravar(async () => {
            const resultado = await acaoTrocarSenhaPorLink(token, senha);
            if (resultado.ok) {
              setTrocada(true);
              router.replace(resultado.valor.entrou ? "/" : "/entrar");
            }
            return resultado;
          });
        }}
      >
        <CampoDeSenha rotulo="Senha nova" valor={senha} mudar={setSenha} erro={erroDe("senha_curta", "senha_longa", "senha_fraca")} nova />
        <p role="alert" className="erro">{aviso}</p>
        <button className="botao principal" disabled={gravando}>{gravando ? "Aguarde…" : "Salvar e entrar"}</button>
      </form>
    </>
  );
}
