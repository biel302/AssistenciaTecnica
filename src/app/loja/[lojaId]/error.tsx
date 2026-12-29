"use client";

export default function Falhou({ reset }: { reset: () => void }) {
  return (
    <div className="vazio" role="alert">
      <h1>Não foi possível carregar</h1>
      <p style={{ marginTop: 8 }}>Confira a internet e tente de novo. Nada do que estava salvo se perdeu.</p>
      <button className="botao principal" onClick={reset}>Tentar de novo</button>
    </div>
  );
}
