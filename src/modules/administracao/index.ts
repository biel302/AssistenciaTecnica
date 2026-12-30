import { bancoDaSessao } from "@/platform/banco";

export interface LojaCadastrada {
  id: string;
  nome: string;
  criadaEm: string;
  donos: { id: string; nome: string }[];
}

/** Só para a administração, que vê nomes de lojas e donos e nada do que há dentro delas. */
export async function lerLojas(): Promise<LojaCadastrada[]> {
  const banco = await bancoDaSessao();
  const { data } = await banco.rpc("lojas_da_plataforma").throwOnError();
  const lojas = new Map<string, LojaCadastrada>();
  // Uma linha por dono.
  for (const l of data as (Omit<(typeof data)[number], "dono_id" | "dono_nome"> & { dono_id: string | null; dono_nome: string | null })[]) {
    const loja = lojas.get(l.loja_id) ?? { id: l.loja_id, nome: l.loja_nome, criadaEm: l.criada_em, donos: [] };
    if (l.dono_id !== null && l.dono_nome !== null) loja.donos.push({ id: l.dono_id, nome: l.dono_nome });
    lojas.set(l.loja_id, loja);
  }
  return [...lojas.values()];
}

export async function lerConvitesDeLoja(): Promise<{ id: string; expiraEm: string }[]> {
  const banco = await bancoDaSessao();
  const { data } = await banco.rpc("convites_de_loja").throwOnError();
  return data.map((c) => ({ id: c.id, expiraEm: c.expira_em }));
}

/** Devolve o token do convite: quem usar cria uma loja e vira dono dela. */
export async function criarConviteDeLoja(): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco.rpc("criar_convite_de_loja").throwOnError();
  return data;
}
