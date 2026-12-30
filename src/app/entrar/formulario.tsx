"use client";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { acaoEntrar } from "./acoes";

async function tentarEntrar(anterior: string, dados: FormData): Promise<string> {
  try {
    return await acaoEntrar(anterior, dados);
  } catch (erro) {
    // Quem entrou é redirecionado, e isso também chega aqui como erro.
    unstable_rethrow(erro);
    return "Sem resposta do servidor. Confira a internet e tente de novo.";
  }
}

export function FormularioDeEntrada() {
  const [aviso, entrar, entrando] = useActionState(tentarEntrar, "");
  const [email, setEmail] = useState("");
  const senha = useRef<HTMLInputElement>(null);
  // Ao recusar, a senha é apagada: é o que a pessoa digita de novo.
  useEffect(() => { if (aviso && !entrando) senha.current?.focus(); }, [aviso, entrando]);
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
        <input ref={senha} name="senha" type="password" required autoComplete="current-password" />
      </label>
      <p role="alert" className="erro">{aviso}</p>
      <button className="botao principal" disabled={entrando}>{entrando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
