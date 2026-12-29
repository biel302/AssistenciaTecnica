import { bancoDaSessao } from "@/platform/banco";
import type { Database } from "@/platform/banco.types";

type Enums = Database["public"]["Enums"];
export type SituacaoOs = Enums["situacao_os"];
export type TipoAparelho = Enums["tipo_aparelho"];
export type ResultadoTeste = Enums["resultado_teste"];

/** Situações em que o cliente precisa saber o porquê. */
type SituacaoComMotivo = "nao_aprovada" | "sem_solucao" | "cancelada";

export async function abrirOs(os: {
  lojaId: string;
  clienteId: string;
  tipoAparelho: TipoAparelho;
  modelo: string;
  relato: string;
}): Promise<string> {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .rpc("abrir_os", {
      p_loja_id: os.lojaId,
      p_cliente_id: os.clienteId,
      p_tipo_aparelho: os.tipoAparelho,
      p_modelo: os.modelo,
      p_relato: os.relato,
    })
    .throwOnError();
  return data;
}

/** Os caminhos possíveis a partir da situação atual, para a tela mostrar só eles. */
export async function proximasSituacoes(de: SituacaoOs) {
  const banco = await bancoDaSessao();
  const { data } = await banco
    .from("os_transicoes")
    .select("para, exige_motivo")
    .eq("de", de)
    .throwOnError();
  return data.map((t) => ({ para: t.para, exigeMotivo: t.exige_motivo }));
}

/** Mudar para "entregue" registra a retirada e inicia a garantia. */
export async function mudarSituacao(
  os: { lojaId: string; osId: string },
  mudanca:
    | { para: SituacaoComMotivo; motivo: string }
    | { para: Exclude<SituacaoOs, SituacaoComMotivo | "aberta">; motivo?: string },
): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("mudar_situacao_os", {
      p_loja_id: os.lojaId,
      p_os_id: os.osId,
      p_para: mudanca.para,
      ...(mudanca.motivo === undefined ? {} : { p_motivo: mudanca.motivo }),
    })
    .throwOnError();
}

/** Para o aparelho que volta ao cliente sem conserto. */
export async function registrarRetirada(os: { lojaId: string; osId: string }): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("registrar_retirada_os", { p_loja_id: os.lojaId, p_os_id: os.osId })
    .throwOnError();
}

export async function registrarTeste(teste: {
  lojaId: string;
  osId: string;
  momento: Enums["momento_checklist"];
  item: string;
  resultado: ResultadoTeste;
}): Promise<void> {
  const banco = await bancoDaSessao();
  await banco
    .rpc("registrar_teste_os", {
      p_loja_id: teste.lojaId,
      p_os_id: teste.osId,
      p_momento: teste.momento,
      p_item: teste.item,
      p_resultado: teste.resultado,
    })
    .throwOnError();
}
