import Link from "next/link";
import { notFound } from "next/navigation";
import { minhasLojas } from "@/modules/acesso";
import { Espera } from "@/app/_ui/espera";
import { Icone } from "@/app/_ui/icone";
import { EnvioDeFotos } from "./fotos/envio";
import { Sair } from "./sair";

export default async function LayoutDaLoja({ children, params }: LayoutProps<"/loja/[lojaId]">) {
  const { lojaId } = await params;
  const lojas = await minhasLojas();
  const loja = lojas.find((l) => l.id === lojaId);
  if (!loja) notFound();
  return (
    <div className="quadro">
      <nav className="trilho" aria-label="Principal">
        <div className="loja" title={loja.nome}>{loja.nome}</div>
        <Link href={`/loja/${lojaId}/os`} aria-current="true">
          <Icone nome="os" tamanho={20} />
          <span>Ordens de serviço</span>
          <Espera />
        </Link>
        {lojas.length > 1 && (
          <Link href="/" className="secundario">
            <Icone nome="troca" tamanho={20} />
            <span>Trocar de loja</span>
          </Link>
        )}
        <Sair />
      </nav>
      <main className="conteudo">
        <EnvioDeFotos />
        {children}
      </main>
    </div>
  );
}
