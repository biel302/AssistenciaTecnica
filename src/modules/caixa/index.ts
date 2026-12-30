import { type Centavos, centavos } from "@/modules/dinheiro";
import { bancoDaSessao } from "@/platform/banco";
import type { Database } from "@/platform/banco.types";
import { FORMAS, type FormaPagamento, type TipoLancamento } from "./regras";

type LinhaDaLista = Database["public"]["Views"]["lancamentos_lista"]["Row"];

export interface Lancamento {
  id: string;
  tipo: TipoLancamento;
  forma: FormaPagamento;
  /** Com sinal: negativo é dinheiro que saiu. */
  valor: Centavos;
  motivo: string;
  em: string;
  por: string | null;
  osNumero: number | null;
  estornado: boolean;
}

export interface CaixaResumido {
  id: string;
  abertoEm: string;
  abertoPor: string | null;
  fechadoEm: string | null;
  fechadoPor: string | null;
  /** Contado menos esperado; null enquanto está aberto. */
  diferenca: Centavos | null;
  /** Toda forma bateu. Diferença zero não basta: falta em uma e sobra em outra se anulam. */
  confere: boolean;
}

export interface Caixa extends CaixaResumido {
  formas: { forma: FormaPagamento; esperado: Centavos; contado: Centavos | null }[];
  lancamentos: Lancamento[];
}

function lerLancamento(l: LinhaDaLista): Lancamento {
  const { id, tipo, forma, valor_centavos, motivo, criado_em } = l;
  if (id === null || tipo === null || forma === null || valor_centavos === null || motivo === null || criado_em === null) {
    throw new Error("lancamentos_lista veio incompleta.");
  }
  return {
    id,
    tipo,
    forma,
    valor: centavos(valor_centavos),
    motivo,
    em: criado_em,
    por: l.por_nome,
    osNumero: l.os_numero,
    estornado: l.estornado === true,
  };
}

function resumirCaixa(c: Database["public"]["Views"]["caixas_lista"]["Row"]): CaixaResumido {
  if (c.id === null || c.aberto_em === null) throw new Error("caixas_lista veio incompleta.");
  return {
    id: c.id,
    abertoEm: c.aberto_em,
    abertoPor: c.aberto_por_nome,
    fechadoEm: c.fechado_em,
    fechadoPor: c.fechado_por_nome,
    diferenca: c.diferenca_centavos === null ? null : centavos(c.diferenca_centavos),
    confere: c.confere === true,
  };
}

/** O caixa pedido, ou o que está aberto agora. Null se não houver. */
export async function lerCaixa(lojaId: string, qual: { id: string } | "aberto"): Promise<Caixa | null> {
  const banco = await bancoDaSessao();
  const consulta = banco.from("caixas_lista").select().eq("loja_id", lojaId).throwOnError();
  const { data } = await (qual === "aberto" ? consulta.is("fechado_em", null) : consulta.eq("id", qual.id))
    .maybeSingle()
    .throwOnError();
  if (!data) return null;
  const caixa = resumirCaixa(data);
  const [conferencia, lancamentos] = await Promise.all([
    banco
      .from("conferencia_do_caixa")
      .select("forma, esperado_centavos, contado_centavos")
      .eq("loja_id", lojaId)
      .eq("caixa_id", caixa.id)
      .throwOnError(),
    banco
      .from("lancamentos_lista")
      .select()
      .eq("loja_id", lojaId)
      .eq("caixa_id", caixa.id)
      .order("criado_em", { ascending: false })
      .throwOnError(),
  ]);
  return {
    ...caixa,
    formas: FORMAS.map((forma) => {
      const linha = conferencia.data.find((l) => l.forma === forma);
      if (linha?.esperado_centavos == null) throw new Error(`conferencia_do_caixa veio sem ${forma}.`);
      return {
        forma,
        esperado: centavos(linha.esperado_centavos),
        contado: linha.contado_centavos === null ? null : centavos(linha.contado_centavos),
      };
    }),
    lancamentos: lancamentos.data.map(lerLancamento),
  };
}

/** Os últimos caixas já fechados, do mais recente para o mais antigo. */
export async function listarCaixasFechados(lojaId: string): Promise<CaixaResumido[]> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("caixas_lista")
    .select()
    .eq("loja_id", lojaId)
    .not("fechado_em", "is", null)
    .order("aberto_em", { ascending: false })
    .limit(30)
    .throwOnError();
  return data.map(resumirCaixa);
}

/** O aberto, se houver: enquanto um está aberto, o banco não deixa abrir outro. Null se a loja nunca abriu. */
export async function lerUltimoCaixa(lojaId: string): Promise<{ abertoEm: string; aberto: boolean } | null> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("caixas")
    .select("aberto_em, fechado_em")
    .eq("loja_id", lojaId)
    .order("aberto_em", { ascending: false })
    .limit(1)
    .maybeSingle()
    .throwOnError();
  return data && { abertoEm: data.aberto_em, aberto: data.fechado_em === null };
}

export async function temCaixaAberto(lojaId: string): Promise<boolean> {
  return (await lerUltimoCaixa(lojaId))?.aberto === true;
}

/** O que entrou e o que foi estornado por causa de uma OS. Quanto falta está em `lerOs`. */
export async function lerLancamentosDaOs(os: { lojaId: string; osId: string }): Promise<Lancamento[]> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("lancamentos_lista")
    .select()
    .eq("loja_id", os.lojaId)
    .eq("os_id", os.osId)
    .order("criado_em", { ascending: false })
    .throwOnError();
  return data.map(lerLancamento);
}

/** O banco recusa receber mais do que a OS deve. */
export async function receberOs(recebimento: {
  /** Criado pela tela: repetir o mesmo pedido não recebe duas vezes. */
  id: string;
  lojaId: string;
  osId: string;
  forma: FormaPagamento;
  valor: Centavos;
}): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("receber_os", {
      p_id: recebimento.id,
      p_loja_id: recebimento.lojaId,
      p_os_id: recebimento.osId,
      p_forma: recebimento.forma,
      p_valor_centavos: recebimento.valor,
    })
    .throwOnError();
}

export async function abrirCaixa(lojaId: string, fundo: Centavos): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("abrir_caixa", { p_loja_id: lojaId, p_fundo_centavos: fundo })
    .throwOnError();
  return data;
}

/** O valor é sempre positivo: quem define o sinal é o tipo. */
export async function lancarNoCaixa(lancamento: {
  /** Criado pela tela: repetir o mesmo pedido não lança duas vezes. */
  id: string;
  lojaId: string;
  tipo: "entrada" | "saida";
  forma: FormaPagamento;
  valor: Centavos;
  motivo: string;
}): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("lancar_no_caixa", {
      p_id: lancamento.id,
      p_loja_id: lancamento.lojaId,
      p_tipo: lancamento.tipo,
      p_forma: lancamento.forma,
      p_valor_centavos: lancamento.valor,
      p_motivo: lancamento.motivo,
    })
    .throwOnError();
  return data;
}

export async function estornarLancamento(estorno: {
  lojaId: string;
  lancamentoId: string;
  motivo: string;
}): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("estornar_lancamento", {
      p_loja_id: estorno.lojaId,
      p_lancamento_id: estorno.lancamentoId,
      p_motivo: estorno.motivo,
    })
    .throwOnError();
  return data;
}

/** Exige a contagem de todas as formas de pagamento, mesmo que seja zero. */
export async function fecharCaixa(
  lojaId: string,
  contado: Record<FormaPagamento, Centavos>,
): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("fechar_caixa", { p_loja_id: lojaId, p_contado: contado })
    .throwOnError();
  return data;
}
