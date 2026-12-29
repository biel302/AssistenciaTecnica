import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { minhasLojas } from "@/modules/acesso";
import { acaoSair } from "./entrar/acoes";
import { PrimeiraLoja } from "./primeira-loja";

export const metadata: Metadata = { title: "Escolher loja" };

export default async function Inicio() {
  const lojas = await minhasLojas();
  const [unica] = lojas;
  if (lojas.length === 1 && unica) redirect(`/loja/${unica.id}/os`);
  return (
    <main className="entrada">
      {lojas.length === 0 ? (
        <PrimeiraLoja />
      ) : (
        <>
          <h1>Escolha a loja</h1>
          <ul className="pilha">
            {lojas.map((loja) => (
              <li key={loja.id}>
                <Link href={`/loja/${loja.id}/os`}>{loja.nome}</Link>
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
