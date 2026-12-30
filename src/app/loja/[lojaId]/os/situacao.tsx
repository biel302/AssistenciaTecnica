import { escreverDia } from "@/app/_ui/datas";
import { Icone } from "@/app/_ui/icone";
import type { ResumoDaOs } from "@/modules/ordem-servico";
import type { SituacaoOs } from "@/modules/ordem-servico/regras";
import { emDias, SITUACOES } from "./nomes";

export function Situacao({ situacao }: { situacao: SituacaoOs }) {
  const { nome, icone } = SITUACOES[situacao];
  return (
    <span className={`situacao s-${situacao}`}>
      <Icone nome={icone} tamanho={16} />
      {nome}
    </span>
  );
}

/** Só enquanto o conserto está em andamento: depois de pronta, o prazo já não cobra ninguém. */
export function textoDoPrazo({
  prazo,
  situacao,
}: Pick<ResumoDaOs, "prazo" | "situacao">): { texto: string; atrasado: boolean } | null {
  if (!prazo || !["aberta", "aguardando_aprovacao", "em_reparo"].includes(situacao)) return null;
  const { dia, diasRestantes } = prazo;
  if (diasRestantes < 0) return { texto: `Prazo venceu há ${emDias(-diasRestantes)}`, atrasado: true };
  return { texto: diasRestantes === 0 ? "Prazo: hoje" : `Prazo: ${escreverDia(dia).slice(0, 5)}`, atrasado: false };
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
