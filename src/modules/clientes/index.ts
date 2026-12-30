import { padroesDeBusca } from "@/modules/busca";
import { bancoDaSessao } from "@/platform/banco";

export interface ClienteEncontrado {
  id: string;
  nome: string;
  telefone: string | null;
}

export async function buscarClientes(lojaId: string, texto: string): Promise<ClienteEncontrado[]> {
  const padroes = padroesDeBusca(texto);
  if (padroes.length === 0) return [];
  const banco = await bancoDaSessao();
  let consulta = banco
    .from("clientes_lista")
    .select("id, nome, telefone")
    .eq("loja_id", lojaId)
    .order("nome")
    .limit(6)
    .throwOnError();
  for (const padrao of padroes) consulta = consulta.ilike("busca", padrao);
  const { data } = await consulta.throwOnError();
  return data.flatMap((c) =>
    c.id !== null && c.nome !== null ? [{ id: c.id, nome: c.nome, telefone: c.telefone }] : [],
  );
}

const POR_PAGINA = 50;

export interface ClienteNaLista extends ClienteEncontrado {
  totalDeOs: number;
  naLoja: number;
  ultimaOsEm: string | null;
}

/** Em ordem alfabética. A busca aceita nome, telefone, documento e e-mail. */
export async function listarClientes(lojaId: string, { busca, paginas }: { busca: string; paginas: number }) {
  const banco = await bancoDaSessao();
  let consulta = banco
    .from("clientes_lista")
    .select("id, nome, telefone, total_os, na_loja, ultima_os_em", { count: "exact" })
    .eq("loja_id", lojaId)
    .order("ordem")
    .order("id")
    .limit(POR_PAGINA * paginas)
    .throwOnError();
  for (const padrao of padroesDeBusca(busca)) consulta = consulta.ilike("busca", padrao);
  const { data, count } = await consulta.throwOnError();
  const clientes = data.map((c): ClienteNaLista => {
    if (c.id === null || c.nome === null) throw new Error("clientes_lista veio incompleta.");
    return {
      id: c.id,
      nome: c.nome,
      telefone: c.telefone,
      totalDeOs: c.total_os ?? 0,
      naLoja: c.na_loja ?? 0,
      ultimaOsEm: c.ultima_os_em,
    };
  });
  return { clientes, total: count ?? clientes.length };
}

export interface Cliente extends ClienteEncontrado {
  email: string | null;
  /** Só letras e dígitos. */
  documento: string | null;
  desde: string;
}

export async function lerCliente(lojaId: string, id: string): Promise<Cliente | null> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("clientes")
    .select("id, nome, telefone, email, documento:cpf_cnpj, desde:criado_em")
    .eq("loja_id", lojaId)
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  return data;
}

/** Só os campos informados mudam; vazio apaga. O valor anterior fica no histórico das OS dele. */
export async function corrigirCliente(
  lojaId: string,
  id: string,
  dados: { nome?: string; telefone?: string; email?: string; documento?: string },
): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("corrigir_cliente", {
      p_loja_id: lojaId,
      p_cliente_id: id,
      ...(dados.nome === undefined ? {} : { p_nome: dados.nome }),
      ...(dados.telefone === undefined ? {} : { p_telefone: dados.telefone }),
      ...(dados.email === undefined ? {} : { p_email: dados.email }),
      ...(dados.documento === undefined ? {} : { p_cpf_cnpj: dados.documento }),
    })
    .throwOnError();
}
