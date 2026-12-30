import type { Metadata } from "next";
import Link from "next/link";
import { meuEmail, minhasLojas, souAdministrador, souDono } from "@/modules/acesso";
import { escreverDocumento } from "@/modules/documento";
import { lerEquipe } from "@/modules/equipe";
import { lerLoja } from "@/modules/loja";
import { escreverTelefone } from "@/modules/telefone";
import { Sair } from "../sair";
import { EditarLoja } from "./dados-da-loja";
import { Equipe } from "./equipe";
import { TrocarSenha } from "./trocar-senha";

export const metadata: Metadata = { title: "Ajustes" };

export default async function Ajustes({ params }: PageProps<"/loja/[lojaId]/ajustes">) {
  const { lojaId } = await params;
  const [email, lojas, dono, administrador, loja] = await Promise.all([
    meuEmail(), minhasLojas(), souDono(lojaId), souAdministrador(), lerLoja(lojaId),
  ]);
  const equipe = dono ? await lerEquipe(lojaId) : null;
  return (
    <>
      <h1>Ajustes</h1>
      <div className="secoes">
        {equipe && <Equipe lojaId={lojaId} lojaNome={loja.nome} membros={equipe.membros} links={equipe.links} />}
        {dono && (
          <section>
            <h2>Dados da loja</h2>
            <dl className="dados" style={{ marginBottom: 16 }}>
              <div><dt>Nome</dt><dd>{loja.nome}</dd></div>
              <div><dt>CNPJ ou CPF</dt><dd>{loja.documento ? escreverDocumento(loja.documento) : "Não informado"}</dd></div>
              <div><dt>Telefone</dt><dd>{loja.telefone ? escreverTelefone(loja.telefone) : "Não informado"}</dd></div>
              <div><dt>Endereço</dt><dd>{loja.endereco ?? "Não informado"}</dd></div>
            </dl>
            <EditarLoja lojaId={lojaId} atual={loja} />
          </section>
        )}
        <section>
          <h2>Minha conta</h2>
          <p style={{ margin: "8px 0 16px" }}>
            {email}, {dono ? "dono" : "funcionário"} da {loja.nome}.
          </p>
          <TrocarSenha />
          <div className="botoes" style={{ marginTop: 16 }}>
            {lojas.length > 1 && <Link href="/" className="botao">Trocar de loja</Link>}
            {administrador && <Link href="/administracao" className="botao">Administração do sistema</Link>}
            <Sair comum />
          </div>
        </section>
      </div>
    </>
  );
}
