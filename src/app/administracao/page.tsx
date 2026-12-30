import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { minhasLojas, souAdministrador } from "@/modules/acesso";
import { lerConvitesDeLoja, lerLojas } from "@/modules/administracao";
import { Lojas } from "./lojas";
import { acaoSair } from "../entrar/acoes";

export const metadata: Metadata = { title: "Administração" };

export default async function Administracao() {
  if (!(await souAdministrador())) notFound();
  const [lojas, convites, minhas] = await Promise.all([lerLojas(), lerConvitesDeLoja(), minhasLojas()]);
  return (
    <main className="conteudo avulso">
      <div className="cabeca">
        <h1>Administração do sistema</h1>
        <div className="botoes">
          {minhas.length > 0 && <Link href="/" className="botao">Voltar para a loja</Link>}
          <form action={acaoSair}><button className="botao">Sair</button></form>
        </div>
      </div>
      <p className="nota" style={{ marginTop: 8 }}>
        Aqui se liberam lojas novas. Os clientes, as OS e o caixa de cada loja só a equipe dela vê.
      </p>
      <Lojas lojas={lojas} convites={convites} />
    </main>
  );
}
