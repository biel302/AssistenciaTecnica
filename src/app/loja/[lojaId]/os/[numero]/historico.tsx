import { escreverDia, escreverMomento } from "@/app/_ui/datas";
import type { Evento } from "@/modules/ordem-servico";
import { CAMPOS_CORRIGIDOS, SITUACOES } from "../nomes";

function escrever(campo: string, valor: string | null): string {
  if (valor === null) return "vazio";
  return campo === "prazo" ? escreverDia(valor) : valor;
}

export function Historico({ eventos }: { eventos: Evento[] }) {
  return (
    <ol className="historico">
      {eventos.map((e) => (
        <li key={e.chave}>
          <strong>
            {e.tipo === "situacao" && SITUACOES[e.situacao].nome}
            {e.tipo === "retirada" && "Cliente retirou o aparelho"}
            {e.tipo === "correcao" && `${CAMPOS_CORRIGIDOS[e.campo] ?? e.campo}: ${e.campo === "senha" ? "alterada" : "corrigido"}`}
          </strong>
          {e.tipo === "situacao" && e.motivo && <div>{e.motivo}</div>}
          {e.tipo === "correcao" && e.campo !== "senha" && (
            <div>
              De “{escrever(e.campo, e.antes)}” para “{escrever(e.campo, e.depois)}”
            </div>
          )}
          <div className="nota">
            {escreverMomento(e.em)}
            {e.por && `, ${e.por}`}
          </div>
        </li>
      ))}
    </ol>
  );
}
