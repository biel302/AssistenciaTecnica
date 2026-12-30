import type { Metadata } from "next";
import Link from "next/link";
import { Aviso, Bloco } from "@/app/_ui/bloco";
import { meuEmail, minhasLojas, souAdministrador, souDono } from "@/modules/acesso";
import { escreverDocumento } from "@/modules/documento";
import { lerEquipe } from "@/modules/equipe";
import { lerLoja } from "@/modules/loja";
import { faltamNaLoja } from "@/modules/loja/regras";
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
  const faltam = faltamNaLoja(loja);
  return (
    <>
      <h1>Ajustes</h1>
      <div className="colunas em-blocos">
        {equipe && (
          <div className="larga">
            <Equipe lojaId={lojaId} lojaNome={loja.nome} membros={equipe.membros} links={equipe.links} />
          </div>
        )}
        <div className="metade em-blocos">
          {dono && (
            <Bloco titulo="Dados da loja" icone="loja" nota="Saem no cabeçalho de todos os papéis entregues ao cliente.">
              {faltam.length > 0 && <Aviso tom="atencao">Falta informar: {faltam.join(", ")}.</Aviso>}
              <dl className="dados">
                <div><dt>Nome</dt><dd>{loja.nome}</dd></div>
                <div><dt>CNPJ ou CPF</dt><dd>{loja.documento ? escreverDocumento(loja.documento) : "Não informado"}</dd></div>
                <div><dt>Telefone</dt><dd>{loja.telefone ? escreverTelefone(loja.telefone) : "Não informado"}</dd></div>
                <div><dt>Endereço</dt><dd>{loja.endereco ?? "Não informado"}</dd></div>
              </dl>
              <EditarLoja lojaId={lojaId} atual={loja} avisar={false} />
            </Bloco>
          )}
          <Bloco titulo="Minha conta" icone="clientes" nota={`Você é ${dono ? "dono" : "funcionário"} da ${loja.nome}.`}>
            <dl className="dados"><div><dt>E-mail para entrar</dt><dd>{email}</dd></div></dl>
            <TrocarSenha />
            <div className="botoes">
              {lojas.length > 1 && <Link href="/" className="botao">Trocar de loja</Link>}
              <Sair comum />
            </div>
          </Bloco>
          {administrador && (
            <Bloco titulo="Administração do sistema" icone="cadeado" nota="Só quem administra o sistema vê este quadro. Libere lojas novas e ajude donos que esqueceram a senha.">
              <Link href="/administracao" className="botao">Abrir a administração</Link>
            </Bloco>
          )}
        </div>
      </div>
    </>
  );
}
