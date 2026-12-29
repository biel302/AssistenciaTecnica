"use client";

export function BotaoImprimir() {
  return <button className="botao principal" onClick={() => { window.print(); }}>Imprimir</button>;
}
