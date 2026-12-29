"use client";
import { useActionState } from "react";
import { acaoCriarLoja } from "./entrar/acoes";

export function PrimeiraLoja() {
  const [aviso, criar, criando] = useActionState(acaoCriarLoja, "");
  return (
    <>
      <h1>Cadastre a sua loja</h1>
      <p style={{ marginBottom: 20 }}>
        Trabalha em uma loja que já usa o sistema? Peça ao responsável para incluir você na equipe
        em vez de cadastrar outra.
      </p>
      <form action={criar} className="pilha">
        <label className="campo">
          <span>Nome da loja</span>
          <input name="loja" required maxLength={80} autoComplete="organization" />
        </label>
        <label className="campo">
          <span>Seu nome, como aparece no histórico</span>
          <input name="nome" required maxLength={80} autoComplete="name" />
        </label>
        <p role="alert" className="erro">{aviso}</p>
        <button className="botao principal" disabled={criando}>
          {criando ? "Criando…" : "Criar loja"}
        </button>
      </form>
    </>
  );
}
