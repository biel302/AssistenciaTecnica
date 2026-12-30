import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { meuEmail, minhasLojas, souAdministrador } from "@/modules/acesso";
import { acaoSair } from "./entrar/acoes";

export const metadata: Metadata = { title: "Escolher loja" };

export default async function Inicio() {
  const [lojas, administrador] = await Promise.all([minhasLojas(), souAdministrador()]);
  const [unica] = lojas;
  if (lojas.length === 1 && unica) redirect(`/loja/${unica.id}`);
  if (lojas.length === 0 && administrador) redirect("/administracao");
  return (
    <main className="entrada">
      {lojas.length === 0 ? (
        <>
          <h1>Você ainda não está em uma loja</h1>
          <p>
            Peça um convite ao dono da loja e abra o link que ele enviar, neste mesmo aparelho.
            Sua conta: {await meuEmail()}.
          </p>
        </>
      ) : (
        <>
          <h1>Escolha a loja</h1>
          <ul className="pilha">
            {lojas.map((loja) => (
              <li key={loja.id}>
                <Link className="botao" href={`/loja/${loja.id}`}>{loja.nome}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <form action={acaoSair} style={{ marginTop: 24 }}>
        <button className="botao liso voltar">Sair</button>
      </form>
    </main>
  );
}
