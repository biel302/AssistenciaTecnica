import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Espera } from "@/app/_ui/espera";
import { Icone } from "@/app/_ui/icone";
import { posso } from "@/modules/acesso";
import { faltamNaLoja } from "@/modules/loja/regras";
import { lerLoja } from "@/modules/loja";
import { lerOs } from "@/modules/ordem-servico";
import { EditarLoja } from "../../../../ajustes/dados-da-loja";
import { BotaoImprimir } from "../botao-imprimir";
import { Folha } from "../folha";
import { ehPapel, impedimento, PAPEIS, type Papel } from "../papeis";
import { exigir } from "../../../../exigir";

type Props = PageProps<"/loja/[lojaId]/os/[numero]/imprimir/[papel]">;

/** Vira o nome do arquivo quando a pessoa salva em PDF. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { numero, papel } = await params;
  return { title: `OS ${numero} - ${ehPapel(papel) ? PAPEIS[papel] : "Imprimir"}` };
}

export default async function Imprimir({ params }: Props) {
  const { lojaId, numero, papel } = await params;
  await exigir(lojaId, "atender");
  if (!ehPapel(papel) || !/^\d{1,9}$/.test(numero)) notFound();
  const [os, loja, dono] = await Promise.all([lerOs(lojaId, Number(numero)), lerLoja(lojaId), posso(lojaId, "loja")]);
  if (!os) notFound();

  const motivo = impedimento(papel, os);
  const momento = papel === "checklist-de-entrada" ? "entrada" : papel === "checklist-de-saida" ? "saida" : null;
  const semTeste = momento && os.checklist.every((t) => t.momento !== momento || t.resultado === "nao_testado");
  const faltam = faltamNaLoja(loja);

  return (
    <>
      <Link href={`/loja/${lojaId}/os/${os.numero}`} className="botao liso voltar">
        <Icone nome="voltar" />
        OS {os.numero}
        <Espera />
      </Link>
      <h1 style={{ marginTop: 4 }}>Imprimir OS {os.numero}</h1>
      <nav aria-label="Papéis" className="botoes" style={{ marginTop: 16 }}>
        {(Object.keys(PAPEIS) as Papel[]).map((p) => (
          <Link key={p} href={`/loja/${lojaId}/os/${os.numero}/imprimir/${p}`} replace aria-current={p === papel ? "true" : undefined} className="botao">
            {PAPEIS[p]}
          </Link>
        ))}
      </nav>
      {motivo ? (
        <p className="vazio">{motivo}</p>
      ) : (
        <>
          {semTeste && (
            <p className="demorando" style={{ marginTop: 16 }}>
              Nenhum teste foi marcado: o papel vai sair com tudo como “Não testado”.
            </p>
          )}
          <div className="antes-do-papel">
            <BotaoImprimir />
            {dono ? (
              <EditarLoja lojaId={lojaId} atual={loja} />
            ) : (
              faltam.length > 0 && <span>Falta no cabeçalho da loja: {faltam.join(", ")}. Peça ao dono para completar em Ajustes.</span>
            )}
          </div>
          <Folha papel={papel} os={os} loja={loja} />
        </>
      )}
    </>
  );
}
