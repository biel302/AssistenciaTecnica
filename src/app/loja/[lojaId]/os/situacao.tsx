import { Icone } from "@/app/_ui/icone";
import type { ResumoDaOs } from "@/modules/ordem-servico";
import type { SituacaoOs } from "@/modules/ordem-servico/regras";
import { emDias, escreverDia, SITUACOES } from "./nomes";

export function Situacao({ situacao }: { situacao: SituacaoOs }) {
  const { nome, icone } = SITUACOES[situacao];
  return (
    <span className={`situacao s-${situacao}`}>
      <Icone nome={icone} tamanho={16} />
      {nome}
    </span>
  );
}

/** Vigente, vencida, ainda por começar ou inexistente. */
export function textoDaGarantia({
  garantia,
  naLoja,
  situacao,
}: Pick<ResumoDaOs, "garantia" | "naLoja" | "situacao">): { principal: string; nota: string } {
  if (garantia) {
    const { ate, diasRestantes } = garantia;
    return diasRestantes < 0
      ? { principal: "Vencida", nota: `em ${escreverDia(ate)}` }
      : {
          principal: `Até ${escreverDia(ate)}`,
          nota: diasRestantes === 0 ? "termina hoje" : `restam ${emDias(diasRestantes)}`,
        };
  }
  const semConserto = ["nao_aprovada", "sem_solucao", "cancelada"].includes(situacao);
  return { principal: naLoja && !semConserto ? "Começa na entrega" : "Não se aplica", nota: "" };
}
