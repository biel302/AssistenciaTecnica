import type { NomeDeIcone } from "@/app/_ui/icone";
import type { ResultadoTeste, SituacaoOs, TipoAparelho } from "@/modules/ordem-servico/regras";

export const SITUACOES: Record<SituacaoOs, { nome: string; icone: NomeDeIcone }> = {
  aberta: { nome: "Aberta", icone: "os" },
  aguardando_aprovacao: { nome: "Aguardando aprovação", icone: "relogio" },
  em_reparo: { nome: "Em reparo", icone: "chave" },
  pronta: { nome: "Pronta para entregar", icone: "certo" },
  entregue: { nome: "Entregue", icone: "certoDuplo" },
  nao_aprovada: { nome: "Não aprovada", icone: "traco" },
  sem_solucao: { nome: "Sem solução", icone: "exclamacao" },
  cancelada: { nome: "Cancelada", icone: "xis" },
};

/** O que o botão diz para sair de uma situação e chegar em outra, na ordem de exibição. */
const ACOES: Record<SituacaoOs, Partial<Record<SituacaoOs, string>>> = {
  aberta: {
    em_reparo: "Iniciar reparo",
    aguardando_aprovacao: "Orçamento enviado",
    sem_solucao: "Sem solução",
    cancelada: "Cancelar OS",
  },
  aguardando_aprovacao: {
    em_reparo: "Cliente aprovou",
    nao_aprovada: "Cliente não aprovou",
    cancelada: "Cancelar OS",
  },
  em_reparo: {
    pronta: "Marcar como pronta",
    aguardando_aprovacao: "Novo orçamento enviado",
    sem_solucao: "Sem solução",
    cancelada: "Cancelar OS",
  },
  pronta: { entregue: "Entregar ao cliente", em_reparo: "Voltar para reparo" },
  entregue: {},
  nao_aprovada: { em_reparo: "Cliente mudou de ideia" },
  sem_solucao: { em_reparo: "Tentar de novo" },
  cancelada: {},
};

export function nomeDaAcao(de: SituacaoOs, para: SituacaoOs): string {
  return ACOES[de][para] ?? SITUACOES[para].nome;
}

export function ordemDaAcao(de: SituacaoOs, para: SituacaoOs): number {
  const ordem = Object.keys(ACOES[de]).indexOf(para);
  return ordem === -1 ? Number.MAX_SAFE_INTEGER : ordem;
}

export const TIPOS: Record<TipoAparelho, string> = {
  celular: "Celular",
  tablet: "Tablet",
  notebook: "Notebook",
  desktop: "Desktop",
  outro: "Outro",
};

export const RESULTADOS: Record<ResultadoTeste, { nome: string; icone: NomeDeIcone }> = {
  nao_testado: { nome: "Não testado", icone: "traco" },
  funciona: { nome: "Funciona", icone: "certo" },
  defeito: { nome: "Defeito", icone: "xis" },
};

export function emDias(dias: number): string {
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

export function tempoNaLoja(dias: number): string {
  return dias === 0 ? "no mesmo dia" : `ficou ${emDias(dias)}`;
}

/** "2027-03-29" vira "29/03/2027", sem passar por fuso horário. */
export function escreverDia(data: string): string {
  return data.split("-").reverse().join("/");
}

const dia = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Recife" });

/** O dia de hoje na loja, como "2027-03-29". */
export function hoje(): string {
  return dia.format(new Date());
}

/** O dia, na loja, em que algo aconteceu. */
export function diaDoMomento(instante: string): string {
  return dia.format(new Date(instante));
}

const momento = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Recife",
});
export function escreverMomento(instante: string): string {
  return momento.format(new Date(instante));
}

const curto = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Recife",
});
export function escreverMomentoCurto(instante: string): string {
  return curto.format(new Date(instante));
}

export const DICA_DA_SENHA =
  "Se for desenho, escreva a ordem dos pontos: 1-2-5-8. Só aparece dentro da OS e é apagada na retirada.";

export const TELEFONE_INVALIDO = "Confira o telefone: DDD e número, como (81) 90555-0142.";

export const CAMPOS_CORRIGIDOS: Record<string, string> = {
  modelo: "Marca e modelo",
  relato: "Relato",
  cliente_nome: "Nome do cliente",
  cliente_telefone: "Telefone",
  numero_serie: "IMEI ou número de série",
  acessorios: "Acessórios",
  prazo: "Prazo",
  senha: "Senha do aparelho",
};
