import Link from "next/link";
import { notFound } from "next/navigation";
import { minhasLojas, posso, souAdministrador } from "@/modules/acesso";
import { Icone } from "@/app/_ui/icone";
import { EnvioDeFotos } from "./fotos/envio";
import { ItemDoTrilho } from "./item-do-trilho";
import { Sair } from "./sair";

export default async function LayoutDaLoja({ children, params }: LayoutProps<"/loja/[lojaId]">) {
  const { lojaId } = await params;
  const [lojas, administrador, caixa, atende] = await Promise.all([minhasLojas(), souAdministrador(), posso(lojaId, "caixa"), posso(lojaId, "atender")]);
  const loja = lojas.find((l) => l.id === lojaId);
  if (!loja) notFound();
  return (
    <div className="quadro">
      <a className="pular-menu" href="#conteudo">Pular para o conteúdo</a>
      <nav className="trilho" aria-label="Principal">
        <div className="loja" title={loja.nome}>{loja.nome}</div>
        <ItemDoTrilho href={`/loja/${lojaId}`} icone="inicio" nome="Início" exato />
        <ItemDoTrilho href={`/loja/${lojaId}/os`} icone="os" nome="Ordens de serviço" curto="OS" />
        {caixa && <ItemDoTrilho href={`/loja/${lojaId}/caixa`} icone="caixa" nome="Caixa" />}
        {atende && <ItemDoTrilho href={`/loja/${lojaId}/clientes`} icone="clientes" nome="Clientes" />}
        <ItemDoTrilho href={`/loja/${lojaId}/ajustes`} icone="ajustes" nome="Ajustes" />
        {administrador && (
          <Link href="/administracao" className="so-largo">
            <Icone nome="loja" tamanho={20} />
            <span>Administração</span>
          </Link>
        )}
        {lojas.length > 1 && (
          <Link href="/" className="secundario">
            <Icone nome="troca" tamanho={20} />
            <span>Trocar de loja</span>
          </Link>
        )}
        <Sair />
      </nav>
      <main className="conteudo" id="conteudo" tabIndex={-1}>
        <EnvioDeFotos />
        {children}
      </main>
    </div>
  );
}
