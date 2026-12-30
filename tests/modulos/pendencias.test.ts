import { expect, test, vi } from "vitest";
import { listarPendencias } from "@/app/loja/[lojaId]/pendencias";
import { centavos } from "@/modules/dinheiro";
import { type Filtro, FILTROS } from "@/modules/ordem-servico/regras";

const contar = (valores: Partial<Record<Filtro, number>>) =>
  ({ ...Object.fromEntries(Object.keys(FILTROS).map((f) => [f, 0])), ...valores }) as Record<Filtro, number>;
const AGORA = new Date("2027-03-10T12:00:00-03:00");
const titulos = (dados: Partial<Parameters<typeof listarPendencias>[0]>) => {
  vi.useFakeTimers({ now: AGORA });
  try {
    return listarPendencias({
      contagem: contar({}), aReceber: centavos(0), caixa: { abertoEm: AGORA.toISOString(), aberto: true }, faltamNaLoja: [], comecando: false, soConserto: false, ...dados,
    }).map((p) => p.titulo);
  } finally {
    vi.useRealTimers();
  }
};

test("com tudo em dia não há pendência", () => {
  expect(titulos({ contagem: contar({ todas: 50, "na-loja": 9, entregues: 41 }) })).toEqual([]);
});

test("o mais urgente vem primeiro, no singular e no plural", () => {
  expect(
    titulos({
      contagem: contar({ "prazo-vencido": 1, demorando: 2, prontas: 1, "para-devolver": 1, "aguardando-aprovacao": 3, "a-receber": 1 }),
      aReceber: centavos(12345),
      caixa: { abertoEm: "2027-03-09T18:00:00-03:00", aberto: true },
      faltamNaLoja: ["telefone"],
    }),
  ).toEqual([
    "1 OS com o prazo vencido",
    "O caixa de 09/03 ainda está aberto",
    "2 aparelhos há mais de 7 dias na loja",
    "1 aparelho pronto para entregar",
    "1 aparelho sem conserto para devolver",
    "3 orçamentos esperando resposta",
    "1 OS entregue com valor a receber",
    "Faltam dados da loja",
  ]);
});

test("o caixa aberto perto da meia-noite é de ontem na loja, e não de hoje em Londres", () => {
  // 23h do dia 9 em Recife já é dia 10 em UTC.
  expect(titulos({ caixa: { abertoEm: "2027-03-09T23:00:00-03:00", aberto: true } })).toEqual(["O caixa de 09/03 ainda está aberto"]);
});

test("começando, só o que os primeiros passos não pedem", () => {
  expect(titulos({ comecando: true, caixa: null, faltamNaLoja: ["telefone"] })).toEqual([]);
  expect(titulos({ comecando: true, caixa: { abertoEm: "2027-03-09T18:00:00-03:00", aberto: true } })).toEqual(["O caixa de 09/03 ainda está aberto"]);
});

test("ao técnico, só o que depende do conserto", () => {
  const contagem = contar({ "prazo-vencido": 1, demorando: 1, prontas: 1, "para-devolver": 1, "aguardando-aprovacao": 1 });
  expect(titulos({ soConserto: true, contagem, caixa: null })).toEqual(["1 OS com o prazo vencido", "1 aparelho há mais de 7 dias na loja"]);
});

test("caixa fechado, ou nunca aberto, avisa", () => {
  expect(titulos({ caixa: { abertoEm: "2027-03-09T18:00:00-03:00", aberto: false } })).toEqual(["O caixa está fechado"]);
  expect(titulos({ caixa: null })).toEqual(["O caixa está fechado"]);
});
