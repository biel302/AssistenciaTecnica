import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Aviso } from "@/app/_ui/bloco";
import { minhasLojas, souAdministrador } from "@/modules/acesso";
import { lerConvitesDeLoja, lerLojas } from "@/modules/administracao";
import { ConvidarLojas, LojasCadastradas } from "./lojas";
import { acaoSair } from "../entrar/acoes";

export const metadata: Metadata = { title: "Administração" };

export default async function Administracao() {
  if (!(await souAdministrador())) notFound();
  const [lojas, convites, minhas] = await Promise.all([lerLojas(), lerConvitesDeLoja(), minhasLojas()]);
  return (
    <div className="administracao">
      <header className="topo">
        <h1>Administração do sistema</h1>
        <div className="botoes">
          {minhas.length > 0 && <Link href="/" className="botao">Voltar para a loja</Link>}
          <form action={acaoSair}><button className="botao">Sair</button></form>
        </div>
      </header>
      <main className="conteudo">
        <Aviso tom="info">
          Aqui você libera lojas novas e ajuda donos que perderam a senha. Os clientes, as OS e o caixa das lojas não
          aparecem aqui. Quando um link de senha é usado, a loja vê o registro em Ajustes por 30 dias.
        </Aviso>
        <div className="colunas em-blocos">
          <div className="metade em-blocos"><ConvidarLojas convites={convites} /></div>
          <div className="larga em-blocos"><LojasCadastradas lojas={lojas} /></div>
        </div>
      </main>
    </div>
  );
}
