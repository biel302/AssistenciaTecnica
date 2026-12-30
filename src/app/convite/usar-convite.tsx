"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { CampoDeSenha } from "@/app/_ui/campo-de-senha";
import { useLink } from "@/app/_ui/por-link";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { acaoConferirLink, acaoUsarConvite, acaoUsarOutraConta } from "./acoes";

export function UsarConvite({ conectado }: { conectado: string | null }) {
  const router = useRouter();
  const { token, conferencia } = useLink(acaoConferirLink);
  const { gravando, aviso, erroDe, setAviso, gravar } = useGravacao();
  const [temConta, setTemConta] = useState(false);
  const [nome, setNome] = useState("");
  const [loja, setLoja] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  // Depois de usado o convite, a página ainda está aberta enquanto a loja carrega.
  const [entrando, setEntrando] = useState(false);

  if (conferencia.estado === "conferindo") return <p role="status">Conferindo o convite…</p>;
  if (conferencia.estado === "recusado") {
    return (
      <>
        <h1>Convite</h1>
        <p role="alert">{conferencia.aviso}</p>
        <p style={{ marginTop: 24 }}><Link className="botao" href="/">Ir para a entrada</Link></p>
      </>
    );
  }
  const { link } = conferencia;
  if (link.finalidade === "nova_senha") {
    return <p>Este link é para criar uma senha nova. <a href={`/nova-senha#${token}`}>Criar a senha</a></p>;
  }
  const lojaNova = link.finalidade === "loja_nova";
  const ocupado = gravando || entrando;
  return (
    <>
      <h1>{lojaNova ? "Cadastre a sua loja" : `Entrar na equipe da ${link.loja}`}</h1>
      <form
        className="pilha"
        onSubmit={(e) => {
          e.preventDefault();
          if (ocupado) return;
          gravar(async () => {
            const usado = await acaoUsarConvite(token, {
              nome,
              loja: lojaNova ? loja : null,
              conta: conectado === null ? { nova: !temConta, email, senha } : null,
            });
            if (usado.ok) {
              setEntrando(true);
              router.replace(`/loja/${usado.valor}/os`);
            }
            return usado;
          });
        }}
      >
        {lojaNova && (
          <Campo rotulo="Nome da loja" dica="Sai nos papéis entregues ao cliente.">
            {(a) => <input {...a} required maxLength={80} autoComplete="organization" value={loja} onChange={(e) => { setLoja(e.target.value); }} />}
          </Campo>
        )}
        <Campo rotulo="Seu nome" dica="Aparece no histórico do que você fizer.">
          {(a) => <input {...a} required maxLength={80} autoComplete="name" value={nome} onChange={(e) => { setNome(e.target.value); }} />}
        </Campo>
        {conectado !== null ? (
          <p>
            Você vai usar a conta {conectado}.{" "}
            <button type="button" className="botao liso voltar" disabled={ocupado} onClick={() => { gravar(acaoUsarOutraConta); }}>
              Usar outra conta
            </button>
          </p>
        ) : (
          <>
            <div role="group" aria-label="Conta" className="botoes">
              {[false, true].map((ja) => (
                <button key={String(ja)} type="button" className="botao" aria-pressed={temConta === ja} onClick={() => { setAviso(""); setTemConta(ja); }}>
                  {ja ? "Já tenho conta" : "Criar conta"}
                </button>
              ))}
            </div>
            <Campo rotulo="E-mail" erro={erroDe("email_invalido", "email_ja_cadastrado")} dica={temConta ? "" : "É com ele que você vai entrar no sistema."}>
              {(a) => <input {...a} type="email" required maxLength={200} autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); }} />}
            </Campo>
            <CampoDeSenha rotulo={temConta ? "Senha" : "Crie uma senha"} valor={senha} mudar={setSenha} erro={erroDe("senha_curta", "senha_longa", "senha_fraca", "senha_nao_confere")} nova={!temConta} />
          </>
        )}
        <p role="alert" className="erro">{aviso}</p>
        {erroDe("ja_participa") && <Link className="botao" href="/">Ir para a loja</Link>}
        <button className="botao principal" disabled={ocupado}>
          {ocupado ? "Aguarde…" : lojaNova ? "Criar a loja" : "Entrar na equipe"}
        </button>
      </form>
    </>
  );
}
