import type { NomeDeIcone } from "@/app/_ui/icone";
import type { ResultadoTeste, SituacaoOs, TipoAparelho } from "@/modules/ordem-servico/regras";

export const SITUACOES: Record<SituacaoOs, { nome: string; icone: NomeDeIcone; significado: string }> = {
  aberta: { nome: "Aberta", icone: "os", significado: "O aparelho chegou e ainda não foi mexido." },
  aguardando_aprovacao: { nome: "Aguardando aprovação", icone: "relogio", significado: "O orçamento foi enviado e o cliente não respondeu." },
  em_reparo: { nome: "Em reparo", icone: "chave", significado: "O conserto está em andamento." },
  pronta: { nome: "Pronta para entregar", icone: "certo", significado: "Consertado. Falta o cliente buscar." },
  entregue: { nome: "Entregue", icone: "certoDuplo", significado: "Saiu da loja consertado. A garantia conta desse dia." },
  nao_aprovada: { nome: "Não aprovada", icone: "traco", significado: "O cliente recusou o orçamento. O aparelho volta sem conserto." },
  sem_solucao: { nome: "Sem solução", icone: "exclamacao", significado: "Não dá para consertar. O aparelho volta sem conserto." },
  cancelada: { nome: "Cancelada", icone: "xis", significado: "O serviço foi cancelado. Não tem volta: para retomar, abra outra OS." },
};

/** O que fazer agora, com o aparelho ainda na loja. */
export const PROXIMO_PASSO: Record<Exclude<SituacaoOs, "entregue">, string> = {
  aberta: "Lance as peças e serviços abaixo e envie o orçamento, ou inicie o reparo se já estiver combinado.",
  aguardando_aprovacao: "O cliente precisa responder o orçamento. Se demorar, mande um lembrete.",
  em_reparo: "Quando terminar, marque como pronta. Se aparecer outro defeito, envie um novo orçamento.",
  pronta: "Avise o cliente. Na entrega, preencha o checklist de saída e receba o pagamento.",
  nao_aprovada: "Avise o cliente para buscar o aparelho e registre a retirada quando ele levar.",
  sem_solucao: "Avise o cliente para buscar o aparelho e registre a retirada quando ele levar.",
  cancelada: "Avise o cliente para buscar o aparelho e registre a retirada quando ele levar.",
};

/** Onde o trabalho do técnico termina, o atendimento continua. */
export const PROXIMO_PASSO_DO_TECNICO: typeof PROXIMO_PASSO = {
  aberta: PROXIMO_PASSO.aberta,
  aguardando_aprovacao: "O atendimento está esperando a resposta do cliente ao orçamento. Só continue depois da aprovação.",
  em_reparo: PROXIMO_PASSO.em_reparo,
  pronta: "O conserto terminou. O atendimento avisa o cliente e entrega. Se voltar a dar defeito, reabra o reparo.",
  nao_aprovada: "O atendimento devolve o aparelho ao cliente.",
  sem_solucao: "O atendimento devolve o aparelho ao cliente.",
  cancelada: "O atendimento devolve o aparelho ao cliente.",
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

export const DICA_DA_SENHA =
  "Se for desenho, escreva a ordem dos pontos: 1-2-5-8. Só aparece dentro da OS e é apagada na retirada.";

export const CAMPOS_CORRIGIDOS: Record<string, string> = {
  modelo: "Marca e modelo",
  relato: "Relato",
  cliente_nome: "Nome do cliente",
  cliente_telefone: "Telefone",
  cliente_email: "E-mail do cliente",
  cliente_cpf_cnpj: "CPF ou CNPJ do cliente",
  numero_serie: "IMEI ou número de série",
  acessorios: "Acessórios",
  prazo: "Prazo",
  senha: "Senha do aparelho",
};
