import Link from "next/link";

/** Serve para o endereço errado e para a tela que o papel não abre, sem dizer qual dos dois foi. */
export default function NaoEncontrada() {
  return (
    <>
      <h1>Página não encontrada</h1>
      <div className="vazio">
        <p>Esta página não existe, ou o seu papel na loja não dá acesso a ela. Se precisar dela, fale com o dono.</p>
        <Link className="botao principal" href="/">Ir para o início</Link>
      </div>
    </>
  );
}
