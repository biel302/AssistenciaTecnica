"use client";
import { useActionState, useState } from "react";
import { acaoEntrar } from "./acoes";

export function FormularioDeEntrada() {
  const [aviso, entrar, entrando] = useActionState(acaoEntrar, "");
  const [email, setEmail] = useState("");
  return (
    <form action={entrar} className="pilha">
      <label className="campo">
        <span>E-mail</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => { setEmail(e.target.value); }}
        />
      </label>
      <label className="campo">
        <span>Senha</span>
        <input name="senha" type="password" required autoComplete="current-password" />
      </label>
      <p role="alert" className="erro">{aviso}</p>
      <button className="botao principal" disabled={entrando}>{entrando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
