import { padroesDeBusca } from "@/modules/busca";
import { type Centavos, centavos } from "@/modules/dinheiro";
import { bancoDaSessao } from "@/platform/banco";
import type { Database } from "@/platform/banco.types";
import {
  DIAS_PARA_DEMORAR,
  type Filtro,
  FILTROS,
  type Momento,
  type Recorte,
  type ResultadoTeste,
  type SituacaoOs,
  type TipoAparelho,
  type TipoItem,
  type TipoNota,
} from "./regras";

const POR_PAGINA = 50;
const BALDE = "fotos-os";
const MINIATURA = "-mini.jpg";

type LinhaDaView = Database["public"]["Views"]["os_lista"]["Row"];
type LinhaDaLista = { [C in keyof typeof COLUNAS]: Exclude<LinhaDaView[C], null> } & {
  cliente_telefone: string | null;
  retirado_em: string | null;
  garantia_ate: string | null;
  garantia_dias_restantes: number | null;
  numero_serie: string | null;
  acessorios: string | null;
  prazo: string | null;
  prazo_dias_restantes: number | null;
};

const COLUNAS = {
  id: true,
  numero: true,
  situacao: true,
  tipo_aparelho: true,
  modelo: true,
  relato: true,
  dias_na_loja: true,
  cliente_id: true,
  cliente_nome: true,
  aberta_em: true,
} as const;

const SELECAO =
  "id, numero, situacao, tipo_aparelho, modelo, relato, dias_na_loja, cliente_id, cliente_nome, cliente_telefone, aberta_em, retirado_em, garantia_ate, garantia_dias_restantes, numero_serie, acessorios, prazo, prazo_dias_restantes";

export interface ResumoDaOs {
  id: string;
  numero: number;
  situacao: SituacaoOs;
  tipoAparelho: TipoAparelho;
  modelo: string;
  relato: string;
  clienteNome: string;
  clienteTelefone: string | null;
  diasNaLoja: number;
  naLoja: boolean;
  abertaEm: string;
  retiradoEm: string | null;
  clienteId: string;
  garantia: { ate: string; diasRestantes: number } | null;
  /** IMEI ou número de série. */
  numeroSerie: string | null;
  acessorios: string | null;
  /** O dia prometido ao cliente; dias negativos: já passou. */
  prazo: { dia: string; diasRestantes: number } | null;
}

/** O Postgres não informa que colunas de view são obrigatórias; aqui se confere uma vez. */
function resumir(linha: Omit<LinhaDaView, "busca" | "loja_id" | "motivo_situacao">): ResumoDaOs {
  for (const coluna of Object.keys(COLUNAS) as (keyof typeof COLUNAS)[]) {
    if (linha[coluna] === null) throw new Error(`os_lista.${coluna} veio vazia.`);
  }
  const l = linha as LinhaDaLista;
  return {
    id: l.id,
    numero: l.numero,
    situacao: l.situacao,
    tipoAparelho: l.tipo_aparelho,
    modelo: l.modelo,
    relato: l.relato,
    clienteId: l.cliente_id,
    clienteNome: l.cliente_nome,
    clienteTelefone: l.cliente_telefone,
    diasNaLoja: l.dias_na_loja,
    naLoja: l.retirado_em === null,
    abertaEm: l.aberta_em,
    retiradoEm: l.retirado_em,
    garantia:
      l.garantia_ate === null || l.garantia_dias_restantes === null
        ? null
        : { ate: l.garantia_ate, diasRestantes: l.garantia_dias_restantes },
    numeroSerie: l.numero_serie,
    acessorios: l.acessorios,
    prazo:
      l.prazo === null || l.prazo_dias_restantes === null
        ? null
        : { dia: l.prazo, diasRestantes: l.prazo_dias_restantes },
  };
}

export type OsNaLista = ResumoDaOs & {
  /** Só no filtro "a receber". */
  falta: Centavos | null;
};

type Banco = Awaited<ReturnType<typeof bancoDaSessao>>;

/** A lista e a contagem de um filtro partem da mesma consulta. */
function consultarFiltro(banco: Banco, lojaId: string, filtro: Filtro, soContar = false) {
  const { naLoja, situacoes, atraso }: Recorte = FILTROS[filtro];
  let consulta = banco.from("os_lista").select(SELECAO, { count: "exact", head: soContar }).eq("loja_id", lojaId).throwOnError();
  if (naLoja) consulta = consulta.is("retirado_em", null);
  if (situacoes) consulta = consulta.in("situacao", situacoes);
  if (atraso === "prazo") consulta = consulta.lt("prazo_dias_restantes", 0);
  if (atraso === "loja") consulta = consulta.gt("dias_na_loja", DIAS_PARA_DEMORAR);
  return consulta;
}

export async function listarOs(
  lojaId: string,
  { filtro, busca, paginas }: { filtro: Filtro; busca: string; paginas: number },
): Promise<{ ordens: OsNaLista[]; total: number }> {
  const banco = await bancoDaSessao();
  const limite = POR_PAGINA * paginas;
  const padroes = padroesDeBusca(busca);
  if (filtro === "a-receber") {
    let consulta = banco
      .from("os_a_receber")
      .select(`${SELECAO}, falta_centavos`, { count: "exact" })
      .eq("loja_id", lojaId)
      // Quem deve há mais tempo primeiro.
      .order("retirado_em")
      .limit(limite)
      .throwOnError();
    for (const padrao of padroes) consulta = consulta.ilike("busca", padrao);
    const { data, count } = await consulta.throwOnError();
    const ordens = data.map((l) => ({ ...resumir(l), falta: centavos(l.falta_centavos ?? 0) }));
    return { ordens, total: count ?? ordens.length };
  }
  const { atraso }: Recorte = FILTROS[filtro];
  let consulta = consultarFiltro(banco, lojaId, filtro).limit(limite).throwOnError();
  // Nos atrasos, o pior primeiro; no resto, a mais nova.
  if (atraso === "prazo") consulta = consulta.order("prazo");
  consulta = consulta.order("numero", { ascending: atraso !== undefined });
  for (const padrao of padroes) consulta = consulta.ilike("busca", padrao);
  const { data, count } = await consulta.throwOnError();
  return { ordens: data.map((l) => ({ ...resumir(l), falta: null })), total: count ?? data.length };
}

/** Da mais nova para a mais antiga, com o que ainda falta receber das entregues. */
export async function listarOsDoCliente(lojaId: string, clienteId: string): Promise<OsNaLista[]> {
  const banco = await bancoDaSessao();
  const [ordens, devidas] = await Promise.all([
    banco
      .from("os_lista")
      .select(SELECAO)
      .eq("loja_id", lojaId)
      .eq("cliente_id", clienteId)
      .order("numero", { ascending: false })
      .limit(200)
      .throwOnError(),
    banco
      .from("os_a_receber")
      .select("id, falta_centavos")
      .eq("loja_id", lojaId)
      .eq("cliente_id", clienteId)
      .throwOnError(),
  ]);
  const falta = new Map(devidas.data.map((d) => [d.id, d.falta_centavos]));
  return ordens.data.map((l) => {
    const valor = falta.get(l.id);
    return { ...resumir(l), falta: valor == null ? null : centavos(valor) };
  });
}

/** Quantas OS há em cada filtro e quanto falta receber das entregues. */
export async function contarOs(lojaId: string): Promise<{ contagem: Record<Filtro, number>; aReceber: Centavos }> {
  const banco = await bancoDaSessao();
  const [{ data }, { data: devido }, vencidas, demorando] = await Promise.all([
    banco.from("os_contagem").select("situacao, na_loja, total").eq("loja_id", lojaId).throwOnError(),
    banco.from("os_a_receber_total").select("quantas, falta_centavos").eq("loja_id", lojaId).maybeSingle().throwOnError(),
    consultarFiltro(banco, lojaId, "prazo-vencido", true).throwOnError(),
    consultarFiltro(banco, lojaId, "demorando", true).throwOnError(),
  ]);
  const contar = (filtro: Filtro) => {
    const { naLoja, situacoes }: Recorte = FILTROS[filtro];
    return data
      .filter((l) => !naLoja || l.na_loja === true)
      .filter((l) => !situacoes || (l.situacao !== null && situacoes.includes(l.situacao)))
      .reduce((soma, l) => soma + (l.total ?? 0), 0);
  };
  const contagem = {
    "na-loja": contar("na-loja"),
    "prazo-vencido": vencidas.count ?? 0,
    demorando: demorando.count ?? 0,
    "aguardando-aprovacao": contar("aguardando-aprovacao"),
    prontas: contar("prontas"),
    "para-devolver": contar("para-devolver"),
    "a-receber": devido?.quantas ?? 0,
    entregues: contar("entregues"),
    "nao-realizadas": contar("nao-realizadas"),
    canceladas: contar("canceladas"),
    todas: contar("todas"),
  };
  return { contagem, aReceber: centavos(devido?.falta_centavos ?? 0) };
}

/** Tudo o que a tela da OS mostra. Devolve null se a OS não existir nesta loja. */
export async function lerOs(lojaId: string, numero: number) {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("os_lista")
    .select(SELECAO)
    .eq("loja_id", lojaId)
    .eq("numero", numero)
    .maybeSingle()
    .throwOnError();
  if (!data) return null;
  const os = resumir(data);

  const [itens, checklist, historico, transicoes, fotos, senha, notas, saldo, baixas] = await Promise.all([
    banco
      .from("os_itens")
      .select("id, tipo, descricao, valor_centavos")
      .eq("loja_id", lojaId)
      .eq("os_id", os.id)
      .is("removido_em", null)
      .order("criado_em")
      .throwOnError(),
    banco
      .from("os_checklist")
      .select("momento, item, resultado, checklist_itens(ordem)")
      .eq("loja_id", lojaId)
      .eq("os_id", os.id)
      .throwOnError(),
    banco
      .from("os_historico_lista")
      .select("chave, situacao, retirada, motivo, campo, antes, depois, em, por_nome")
      .eq("loja_id", lojaId)
      .eq("os_id", os.id)
      .order("em", { ascending: false })
      .order("chave", { ascending: false })
      .throwOnError(),
    banco.from("os_transicoes").select("para, exige_motivo").eq("de", os.situacao).throwOnError(),
    lerFotos(lojaId, os.id),
    // Só se existe: a senha em si vem por lerSenha, quando a pessoa pede.
    banco.from("os_senhas").select("os_id").eq("loja_id", lojaId).eq("os_id", os.id).throwOnError(),
    banco
      .from("os_notas")
      .select("id, tipo, numero, link")
      .eq("loja_id", lojaId)
      .eq("os_id", os.id)
      .is("removida_em", null)
      .order("registrada_em")
      .throwOnError(),
    banco
      .from("os_saldos")
      .select("recebido_centavos, falta_centavos")
      .eq("loja_id", lojaId)
      .eq("os_id", os.id)
      // Sem linha para quem não vê pagamentos.
      .maybeSingle()
      .throwOnError(),
    banco.from("os_baixas_lista").select().eq("loja_id", lojaId).eq("os_id", os.id).order("em").throwOnError(),
  ]);

  return {
    ...os,
    itens: itens.data.map((i) => ({
      id: i.id,
      tipo: i.tipo,
      descricao: i.descricao,
      valor: centavos(i.valor_centavos),
    })),
    total: centavos(itens.data.reduce((soma, i) => soma + i.valor_centavos, 0)),
    /** Null para quem não vê pagamentos: não é o mesmo que nada recebido. */
    pagamento: saldo.data && {
      recebido: centavos(saldo.data.recebido_centavos ?? 0),
      /** Negativo: recebeu mais do que o total de agora. */
      falta: centavos(saldo.data.falta_centavos ?? 0),
      baixas: baixas.data.map(lerBaixa),
    },
    checklist: checklist.data
      .sort((a, b) => a.checklist_itens.ordem - b.checklist_itens.ordem)
      .map(({ momento, item, resultado }) => ({ momento, item, resultado })),
    historico: historico.data.flatMap(lerEvento),
    proximas: os.naLoja
      ? transicoes.data.map((t) => ({ para: t.para, exigeMotivo: t.exige_motivo }))
      : [],
    podeRetirarSemConserto:
      os.naLoja && ["nao_aprovada", "sem_solucao", "cancelada"].includes(os.situacao),
    fotos,
    temSenha: senha.data.length > 0,
    notas: notas.data,
  };
}
export type OsCompleta = NonNullable<Awaited<ReturnType<typeof lerOs>>>;

export interface Baixa {
  id: string;
  valor: Centavos;
  motivo: string;
  em: string;
  por: string | null;
}

function lerBaixa(b: Database["public"]["Views"]["os_baixas_lista"]["Row"]): Baixa {
  const { id, valor_centavos, motivo, em, por_nome: por } = b;
  if (id === null || valor_centavos === null || motivo === null || em === null) {
    throw new Error("os_baixas_lista veio incompleta.");
  }
  return { id, valor: centavos(valor_centavos), motivo, em, por };
}

type LinhaDoHistorico = Omit<
  Database["public"]["Views"]["os_historico_lista"]["Row"],
  "loja_id" | "os_id" | "por"
>;
export type Evento = { chave: string; em: string; por: string | null } & (
  | { tipo: "situacao"; situacao: SituacaoOs; motivo: string | null }
  | { tipo: "retirada" }
  | { tipo: "correcao"; campo: string; antes: string | null; depois: string | null }
);

function lerEvento(h: LinhaDoHistorico): Evento[] {
  if (h.chave === null || h.em === null) return [];
  const comum = { chave: h.chave, em: h.em, por: h.por_nome };
  if (h.campo !== null) return [{ ...comum, tipo: "correcao", campo: h.campo, antes: h.antes, depois: h.depois }];
  if (h.retirada) return [{ ...comum, tipo: "retirada" }];
  return h.situacao === null ? [] : [{ ...comum, tipo: "situacao", situacao: h.situacao, motivo: h.motivo }];
}

export interface FotoDaOs {
  nome: string;
  em: string;
  url: string;
  mini: string;
}

async function lerFotos(lojaId: string, osId: string): Promise<FotoDaOs[]> {
  const banco = await bancoDaSessao();
  const balde = banco.storage.from(BALDE).throwOnError();
  const pasta = `${lojaId}/${osId}`;
  const { data: arquivos } = await balde.list(pasta, {
    limit: 1000,
    sortBy: { column: "created_at", order: "asc" },
  });
  if (!arquivos || arquivos.length === 0) return [];
  const { data: links } = await balde.createSignedUrls(
    arquivos.map((a) => `${pasta}/${a.name}`),
    60 * 60,
  );
  const url = new Map(arquivos.map((a, i) => [a.name, links?.[i]?.signedUrl]));
  return arquivos.flatMap(({ name, created_at }) => {
    const grande = url.get(name);
    if (!grande || name.endsWith(MINIATURA)) return [];
    const mini = url.get(name.replace(".jpg", MINIATURA)) ?? grande;
    return [{ nome: name, em: created_at ?? "", url: grande, mini }];
  });
}

/** Itens do checklist de cada tipo de aparelho, na ordem de teste. */
export async function lerModelosDeChecklist(): Promise<Record<TipoAparelho, string[]>> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("checklist_itens")
    .select("tipo_aparelho, item")
    .order("ordem")
    .throwOnError();
  const modelos: Record<TipoAparelho, string[]> = {
    celular: [],
    tablet: [],
    notebook: [],
    desktop: [],
    outro: [],
  };
  for (const { tipo_aparelho, item } of data) modelos[tipo_aparelho].push(item);
  return modelos;
}

export async function lerNumero(os: Alvo): Promise<number> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("ordens_servico")
    .select("numero")
    .eq("loja_id", os.lojaId)
    .eq("id", os.osId)
    .single()
    .throwOnError();
  return data.numero;
}

/** Null depois da retirada: o banco apaga a senha quando o aparelho sai. */
export async function lerSenha(os: Alvo): Promise<string | null> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("os_senhas")
    .select("senha")
    .eq("loja_id", os.lojaId)
    .eq("os_id", os.osId)
    .maybeSingle()
    .throwOnError();
  return data?.senha ?? null;
}

/** Abre a OS com cliente e checklist de uma vez: ou grava tudo, ou nada. */
export async function abrirOs(os: {
  /** Criado pela tela: repetir o mesmo pedido devolve a mesma OS. */
  id: string;
  lojaId: string;
  cliente: { id: string } | { nome: string; telefone: string | null };
  tipoAparelho: TipoAparelho;
  modelo: string;
  relato: string;
  testes: Record<string, ResultadoTeste>;
  numeroSerie: string;
  acessorios: string;
  prazo: string;
  senha: string;
}): Promise<{ id: string; numero: number }> {
  const banco = await bancoDaSessao();
  const cliente =
    "id" in os.cliente
      ? { p_cliente_id: os.cliente.id }
      : { p_cliente_nome: os.cliente.nome, p_cliente_telefone: os.cliente.telefone ?? "" };
  const { data } = await banco
    .rpc("abrir_os", {
      p_id: os.id,
      p_loja_id: os.lojaId,
      p_tipo_aparelho: os.tipoAparelho,
      p_modelo: os.modelo,
      p_relato: os.relato,
      p_testes: os.testes,
      p_numero_serie: os.numeroSerie,
      p_acessorios: os.acessorios,
      p_prazo: os.prazo,
      p_senha: os.senha,
      ...cliente,
    })
    .single()
    .throwOnError();
  return data;
}

interface Alvo {
  lojaId: string;
  osId: string;
}

/**
 * O banco só aceita os caminhos de `proximas` e recusa a falta de motivo onde ele
 * é exigido. Mudar para "entregue" registra a retirada e inicia a garantia.
 */
export async function mudarSituacao(
  os: Alvo,
  para: Exclude<SituacaoOs, "aberta">,
  motivo: string | null,
): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("mudar_situacao_os", {
      p_loja_id: os.lojaId,
      p_os_id: os.osId,
      p_para: para,
      ...(motivo === null ? {} : { p_motivo: motivo }),
    })
    .throwOnError();
}

export interface Correcao {
  modelo?: string;
  relato?: string;
  clienteNome?: string;
  // Vazio apaga estes:
  clienteTelefone?: string;
  numeroSerie?: string;
  acessorios?: string;
  prazo?: string;
  senha?: string;
}

/**
 * Corrige só os campos informados e guarda o valor anterior no histórico.
 * Da senha, o histórico guarda só quem mudou e quando.
 * O nome e o telefone valem para as OS do cliente que ainda estão na loja.
 */
export async function corrigirOs(os: Alvo, dados: Correcao): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("corrigir_os", {
      p_loja_id: os.lojaId,
      p_os_id: os.osId,
      ...(dados.modelo === undefined ? {} : { p_modelo: dados.modelo }),
      ...(dados.relato === undefined ? {} : { p_relato: dados.relato }),
      ...(dados.clienteNome === undefined ? {} : { p_cliente_nome: dados.clienteNome }),
      ...(dados.clienteTelefone === undefined ? {} : { p_cliente_telefone: dados.clienteTelefone }),
      ...(dados.numeroSerie === undefined ? {} : { p_numero_serie: dados.numeroSerie }),
      ...(dados.acessorios === undefined ? {} : { p_acessorios: dados.acessorios }),
      ...(dados.prazo === undefined ? {} : { p_prazo: dados.prazo }),
      ...(dados.senha === undefined ? {} : { p_senha: dados.senha }),
    })
    .throwOnError();
}

/** Para o aparelho que volta ao cliente sem conserto. */
export async function registrarRetirada(os: Alvo): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("registrar_retirada_os", { p_loja_id: os.lojaId, p_os_id: os.osId })
    .throwOnError();
}

export async function registrarTeste(
  os: Alvo,
  teste: { momento: Momento; item: string; resultado: ResultadoTeste },
): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("registrar_teste_os", {
      p_loja_id: os.lojaId,
      p_os_id: os.osId,
      p_momento: teste.momento,
      p_item: teste.item,
      p_resultado: teste.resultado,
    })
    .throwOnError();
}

export async function adicionarItem(
  os: Alvo,
  item: { tipo: TipoItem; descricao: string; valor: Centavos },
): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("adicionar_item_os", {
      p_loja_id: os.lojaId,
      p_os_id: os.osId,
      p_tipo: item.tipo,
      p_descricao: item.descricao,
      p_valor_centavos: item.valor,
    })
    .throwOnError();
}

export async function removerItem(lojaId: string, itemId: string): Promise<void> {
  const banco = await bancoDaSessao();
  await banco.rpc("remover_item_os", { p_loja_id: lojaId, p_item_id: itemId }).throwOnError();
}

/** A nota é emitida fora do sistema; aqui fica o número (ou a chave) e o link para achá-la depois. */
export async function registrarNota(os: Alvo, nota: { tipo: TipoNota; numero: string; link: string }): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("registrar_nota_os", {
      p_loja_id: os.lojaId,
      p_os_id: os.osId,
      p_tipo: nota.tipo,
      p_numero: nota.numero,
      p_link: nota.link,
    })
    .throwOnError();
}

export async function removerNota(lojaId: string, notaId: string): Promise<void> {
  const banco = await bancoDaSessao();
  await banco.rpc("remover_nota_os", { p_loja_id: lojaId, p_nota_id: notaId }).throwOnError();
}

/** O id vem da tela: repetir um envio cuja resposta se perdeu não duplica a foto. */
export async function adicionarFoto(os: Alvo, foto: { id: string; grande: File; miniatura: File }): Promise<void> {
  if (!/^[\da-f-]{36}$/.test(foto.id)) throw new Error("Id de foto inválido.");
  const banco = await bancoDaSessao();
  const balde = banco.storage.from(BALDE).throwOnError();
  // A miniatura vai antes: se ela falhar, não sobra foto pela metade na OS.
  for (const [final, arquivo] of [[MINIATURA, foto.miniatura], [".jpg", foto.grande]] as const) {
    const caminho = `${os.lojaId}/${os.osId}/${foto.id}${final}`;
    try {
      await balde.upload(caminho, arquivo, { contentType: "image/jpeg" });
    } catch (erro) {
      const jaEnviada = erro instanceof Error && "statusCode" in erro && erro.statusCode === "409";
      if (!jaEnviada) throw erro;
    }
  }
}

/** Só o dono, e só depois da entrega: desiste de cobrar o que falta. Não passa pelo caixa. */
export async function baixarSaldo(os: Alvo, motivo: string): Promise<void> {
  const banco = await bancoDaSessao();
  await banco.rpc("baixar_saldo_os", { p_loja_id: os.lojaId, p_os_id: os.osId, p_motivo: motivo }).throwOnError();
}
