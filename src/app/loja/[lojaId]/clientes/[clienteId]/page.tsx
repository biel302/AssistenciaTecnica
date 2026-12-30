import { diaDoMomento, escreverDia } from "@/app/_ui/datas";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Aviso } from "@/app/_ui/bloco";
import { Espera } from "@/app/_ui/espera";
import { Icone } from "@/app/_ui/icone";
import { lerCliente } from "@/modules/clientes";
import { centavos, escreverReais } from "@/modules/dinheiro";
import { escreverDocumento, pontuarDocumento } from "@/modules/documento";
import { listarOsDoCliente } from "@/modules/ordem-servico";
import { escreverTelefone } from "@/modules/telefone";
import { Situacao, textoDaGarantia } from "../../os/situacao";
import { CorrigirCliente } from "./corrigir-cliente";
import { exigir } from "../../exigir";

export const metadata: Metadata = { title: "Cliente" };

export default async function FichaDoCliente({ params }: PageProps<"/loja/[lojaId]/clientes/[clienteId]">) {
  const { lojaId, clienteId } = await params;
  await exigir(lojaId, "atender");
  if (!/^[\da-f-]{36}$/.test(clienteId)) notFound();
  const [cliente, ordens] = await Promise.all([lerCliente(lojaId, clienteId), listarOsDoCliente(lojaId, clienteId)]);
  if (!cliente) notFound();
  const devendo = ordens.filter((o) => o.falta !== null);
  const total = centavos(devendo.reduce((soma, o) => soma + (o.falta ?? 0), 0));
  return (
    <>
      <Link href={`/loja/${lojaId}/clientes`} className="botao liso voltar"><Icone nome="voltar" />Clientes<Espera /></Link>
      <div className="cabeca" style={{ marginTop: 4 }}>
        <h1>{cliente.nome}</h1>
        <div className="botoes">
          {cliente.telefone && (
            <a className="botao" href={`https://wa.me/55${cliente.telefone}`} target="_blank" rel="noreferrer">Conversar no WhatsApp</a>
          )}
          <Link className="botao principal" href={`/loja/${lojaId}/os/nova?cliente=${cliente.id}`}>
            <Icone nome="mais" />
            Nova OS
            <Espera />
          </Link>
        </div>
      </div>
      {devendo.length > 0 && (
        <Aviso tom="alerta">
          <strong>Deve {escreverReais(total)}</strong> de {devendo.length === 1 ? "1 OS entregue" : `${devendo.length} OS entregues`}. Abra a OS para receber.
        </Aviso>
      )}
      <div className="colunas em-blocos">
        <section className="larga" style={{ gap: 0 }}>
          <h2>Ordens de serviço</h2>
          <ul className="movimento ordens">
            {ordens.map((os) => {
              const garantia = textoDaGarantia(os);
              return (
                <li key={os.id}>
                  <Link href={`/loja/${lojaId}/os/${os.numero}`} prefetch={false}>
                    <strong>OS {os.numero}</strong>
                    <span>{os.modelo}</span>
                    <span><Situacao situacao={os.situacao} /></span>
                    <span className="nota">
                      Aberta em {escreverDia(diaDoMomento(os.abertaEm))}
                      {os.garantia && `. Garantia: ${garantia.principal.toLowerCase()} (${garantia.nota})`}
                    </span>
                    {os.falta !== null && <span className="demorando">Falta receber {escreverReais(os.falta)}</span>}
                    <Espera />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="estreita">
          <h2>Cadastro</h2>
          <dl className="dados" style={{ gridTemplateColumns: "1fr" }}>
            <div><dt>Telefone</dt><dd>{cliente.telefone ? escreverTelefone(cliente.telefone) : "Não informado"}</dd></div>
            <div><dt>CPF ou CNPJ</dt><dd>{cliente.documento ? escreverDocumento(cliente.documento) : "Não informado"}</dd></div>
            <div><dt>E-mail</dt><dd>{cliente.email ?? "Não informado"}</dd></div>
            <div><dt>Cliente desde</dt><dd>{escreverDia(diaDoMomento(cliente.desde))}</dd></div>
          </dl>
          <CorrigirCliente
            lojaId={lojaId}
            clienteId={cliente.id}
            atual={{
              nome: cliente.nome,
              telefone: cliente.telefone ? escreverTelefone(cliente.telefone) : "",
              documento: cliente.documento ? pontuarDocumento(cliente.documento) : "",
              email: cliente.email ?? "",
            }}
          />
        </section>
      </div>
    </>
  );
}
