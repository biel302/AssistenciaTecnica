import { diaDoMomento, escreverDia } from "@/app/_ui/datas";
import type { Metadata } from "next";
import Link from "next/link";
import { Espera } from "@/app/_ui/espera";
import { listarClientes } from "@/modules/clientes";
import { escreverTelefone } from "@/modules/telefone";
import { CampoDeBusca } from "../campo-de-busca";
import { exigir } from "../exigir";

export const metadata: Metadata = { title: "Clientes" };

const MAXIMO_DE_PAGINAS = 20;

export default async function Clientes({ params, searchParams }: PageProps<"/loja/[lojaId]/clientes">) {
  const { lojaId } = await params;
  await exigir(lojaId, "atender");
  const pedido = await searchParams;
  const busca = typeof pedido.busca === "string" ? pedido.busca.slice(0, 100) : "";
  const paginas = Math.min(Math.max(Math.trunc(Number(pedido.paginas)) || 1, 1), MAXIMO_DE_PAGINAS);
  const { clientes, total } = await listarClientes(lojaId, { busca, paginas });
  return (
    <>
      <div className="cabeca">
        <h1>Clientes</h1>
        <Link className="botao" href={`/loja/${lojaId}/os/nova`}>Nova OS<Espera /></Link>
      </div>
      <CampoDeBusca inicial={busca} filtro={null} exemplo="Nome, telefone, CPF ou e-mail" />
      <p role="status" className="nota" style={{ marginTop: 12 }}>
        {total === 1 ? "1 cliente" : `${total} clientes`}{busca && ` para “${busca}”`}
      </p>
      {clientes.length === 0 ? (
        <div className="vazio">
          <p>{busca ? "Nenhum cliente encontrado. Confira o nome ou procure pelo telefone." : "O cliente entra aqui quando você abre a primeira OS dele."}</p>
          {busca
            ? <Link className="botao" href={`/loja/${lojaId}/clientes`}>Ver todos</Link>
            : <Link className="botao principal" href={`/loja/${lojaId}/os/nova`}>Abrir uma OS</Link>}
        </div>
      ) : (
        <ul className="movimento pessoas bloco">
          {clientes.map((c) => (
            <li key={c.id}>
              <Link href={`/loja/${lojaId}/clientes/${c.id}`} prefetch={false}>
                <strong>{c.nome}</strong>
                <span className="telefone">{c.telefone ? escreverTelefone(c.telefone) : "Sem telefone"}</span>
                <span className="nota">
                  {c.totalDeOs} OS{c.ultimaOsEm && `, a última em ${escreverDia(diaDoMomento(c.ultimaOsEm))}`}
                </span>
                <span className="nota">{c.naLoja > 0 && <strong>{c.naLoja === 1 ? "1 aparelho na loja" : `${c.naLoja} aparelhos na loja`}</strong>}</span>
                <Espera />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {clientes.length < total && (
        <div className="mais">
          {paginas < MAXIMO_DE_PAGINAS && (
            <Link className="botao" replace scroll={false} href={{ pathname: `/loja/${lojaId}/clientes`, query: { ...(busca ? { busca } : {}), paginas: `${paginas + 1}` } }}>
              Mostrar mais
              <Espera />
            </Link>
          )}
          <span className="nota">Mostrando {clientes.length} de {total}. Use a busca para achar alguém.</span>
        </div>
      )}
    </>
  );
}
