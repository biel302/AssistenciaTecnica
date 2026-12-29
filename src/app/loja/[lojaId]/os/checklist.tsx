import { Icone } from "@/app/_ui/icone";
import type { ResultadoTeste } from "@/modules/ordem-servico/regras";
import { RESULTADOS } from "./nomes";

/** Sem `aoTestar`, o checklist é só leitura. */
export function Checklist({
  testes,
  aoTestar,
}: {
  testes: { item: string; resultado: ResultadoTeste }[];
  aoTestar?: ((item: string, resultado: ResultadoTeste) => void) | undefined;
}) {
  return (
    <ul className="testes">
      {testes.map(({ item, resultado }) => (
        <li key={item} className="teste">
          <span>{item}</span>
          {aoTestar ? (
            <span role="group" aria-label={item} className="botoes">
              {(["funciona", "defeito"] as const).map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  className={`botao pequeno ${opcao}`}
                  aria-pressed={resultado === opcao}
                  onClick={() => { aoTestar(item, resultado === opcao ? "nao_testado" : opcao); }}
                >
                  {RESULTADOS[opcao].nome}
                </button>
              ))}
            </span>
          ) : (
            <span className={`resultado r-${resultado}`}>
              <Icone nome={RESULTADOS[resultado].icone} tamanho={16} />
              {RESULTADOS[resultado].nome}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function testados(testes: { resultado: ResultadoTeste }[]): string {
  return `${testes.filter((t) => t.resultado !== "nao_testado").length} de ${testes.length} testados`;
}
