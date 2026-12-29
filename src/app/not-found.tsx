import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <main className="entrada">
      <h1>Página não encontrada</h1>
      <p style={{ marginBottom: 20 }}>O endereço está errado ou você não tem acesso a esta loja.</p>
      <Link className="botao principal" href="/">Ir para o início</Link>
    </main>
  );
}
