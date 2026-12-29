import type { Evento } from "@/modules/ordem-servico";
import { CAMPOS_CORRIGIDOS, escreverMomento, SITUACOES } from "../nomes";

export function Historico({ eventos }: { eventos: Evento[] }) {
  return (
    <ol className="historico">
      {eventos.map((e) => (
        <li key={e.chave}>
          <strong>
            {e.tipo === "situacao" && SITUACOES[e.situacao].nome}
            {e.tipo === "retirada" && "Cliente retirou o aparelho"}
            {e.tipo === "correcao" && `${CAMPOS_CORRIGIDOS[e.campo] ?? e.campo}: corrigido`}
          </strong>
          {e.tipo === "situacao" && e.motivo && <div>{e.motivo}</div>}
          {e.tipo === "correcao" && (
            <div>
              De “{e.antes ?? "vazio"}” para “{e.depois ?? "vazio"}”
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
