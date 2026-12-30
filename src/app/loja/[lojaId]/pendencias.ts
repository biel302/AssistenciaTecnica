import type { Tom } from "@/app/_ui/bloco";
import { diaDoMomento, escreverDia, hoje } from "@/app/_ui/datas";
import type { NomeDeIcone } from "@/app/_ui/icone";
import { type Centavos, escreverReais } from "@/modules/dinheiro";
import { DIAS_PARA_DEMORAR, type Filtro } from "@/modules/ordem-servico/regras";

export interface Pendencia {
  titulo: string;
  oQueFazer: string;
  icone: NomeDeIcone;
  tom: Tom;
  /** Dentro da loja. */
  destino: string;
}

/** O que alguém precisa resolver, do mais urgente para o menos. */
export function listarPendencias({
  contagem,
  aReceber,
  caixa,
  faltamNaLoja,
  comecando,
  soConserto,
}: {
  contagem: Record<Filtro, number>;
  aReceber: Centavos;
  caixa: { abertoEm: string; aberto: boolean } | null;
  faltamNaLoja: string[];
  /** Os primeiros passos já pedem o caixa e os dados da loja. */
  comecando: boolean;
  /** Para o técnico: sem o que é do balcão e do caixa. */
  soConserto: boolean;
}): Pendencia[] {
  const lista: Pendencia[] = [];
  const daOs = (filtro: Filtro, um: string, varios: string, resto: Omit<Pendencia, "titulo" | "destino">) => {
    const n = contagem[filtro];
    if (n > 0) lista.push({ titulo: n === 1 ? `1 ${um}` : `${n} ${varios}`, destino: `/os?filtro=${filtro}`, ...resto });
  };
  daOs("prazo-vencido", "OS com o prazo vencido", "OS com o prazo vencido", {
    oQueFazer: soConserto ? "Comece por estes." : "Avise o cliente e combine outro dia.", icone: "calendario", tom: "alerta",
  });
  if (!soConserto && caixa?.aberto && diaDoMomento(caixa.abertoEm) !== hoje()) {
    lista.push({
      titulo: `O caixa de ${escreverDia(diaDoMomento(caixa.abertoEm)).slice(0, 5)} ainda está aberto`,
      oQueFazer: "Feche e abra um novo, para não misturar os dias.", icone: "caixa", tom: "alerta", destino: "/caixa",
    });
  }
  daOs("demorando", `aparelho há mais de ${DIAS_PARA_DEMORAR} dias na loja`, `aparelhos há mais de ${DIAS_PARA_DEMORAR} dias na loja`, {
    oQueFazer: "Veja o que está segurando cada um.", icone: "relogio", tom: "atencao",
  });
  if (soConserto) return lista;
  daOs("prontas", "aparelho pronto para entregar", "aparelhos prontos para entregar", {
    oQueFazer: "Avise os clientes: quem tem telefone cadastrado recebe pelo WhatsApp, de dentro da OS.", icone: "certo", tom: "bom",
  });
  daOs("para-devolver", "aparelho sem conserto para devolver", "aparelhos sem conserto para devolver", {
    oQueFazer: "Peça para o cliente buscar e registre a retirada.", icone: "troca", tom: "atencao",
  });
  daOs("aguardando-aprovacao", "orçamento esperando resposta", "orçamentos esperando resposta", {
    oQueFazer: "Lembre quem ainda não respondeu.", icone: "os", tom: "atencao",
  });
  daOs("a-receber", "OS entregue com valor a receber", "OS entregues com valor a receber", {
    oQueFazer: `Somam ${escreverReais(aReceber)}. Cobre ou registre o pagamento.`, icone: "dinheiro", tom: "atencao",
  });
  if (!comecando && !caixa?.aberto) {
    lista.push({ titulo: "O caixa está fechado", oQueFazer: "Abra antes de receber um pagamento.", icone: "caixa", tom: "atencao", destino: "/caixa" });
  }
  if (!comecando && faltamNaLoja.length > 0) {
    lista.push({
      titulo: "Faltam dados da loja", oQueFazer: `Sem ${faltamNaLoja.join(", ")}, os papéis do cliente saem incompletos.`,
      icone: "loja", tom: "info", destino: "/ajustes",
    });
  }
  return lista;
}
