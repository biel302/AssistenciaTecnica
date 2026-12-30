"use client";
import { useState } from "react";
import { Campo } from "./campo";

/** Com o botão de mostrar, para não precisar digitar duas vezes. */
export function CampoDeSenha({
  rotulo,
  valor,
  mudar,
  nova = false,
  erro = "",
  focar = false,
}: {
  rotulo: string;
  valor: string;
  mudar: (senha: string) => void;
  nova?: boolean;
  erro?: string;
  focar?: boolean;
}) {
  const [visivel, setVisivel] = useState(false);
  return (
    <Campo rotulo={rotulo} erro={erro} dica={nova ? "Pelo menos 8 caracteres." : ""}>
      {(a) => (
        <div className="com-botao">
          <input
            {...a}
            type={visivel ? "text" : "password"}
            required
            autoFocus={focar}
            minLength={nova ? 8 : undefined}
            maxLength={72}
            autoComplete={nova ? "new-password" : "current-password"}
            autoCapitalize="none"
            spellCheck={false}
            value={valor}
            onChange={(e) => { mudar(e.target.value); }}
          />
          <button type="button" className="botao" aria-label={visivel ? "Esconder a senha" : "Mostrar a senha"} onClick={() => { setVisivel(!visivel); }}>
            {visivel ? "Esconder" : "Mostrar"}
          </button>
        </div>
      )}
    </Campo>
  );
}
