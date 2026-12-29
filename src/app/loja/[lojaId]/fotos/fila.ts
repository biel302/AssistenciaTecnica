"use client";
import { useSyncExternalStore } from "react";
import type { Resultado } from "@/modules/avisos";
import type { FotoPronta } from "../os/fotos";

interface Destino {
  lojaId: string;
  osId: string;
  numero: number;
}
interface Estado {
  /** Enviando ou esperando a vez. */
  fila: (Destino & FotoPronta)[];
  falharam: (Destino & FotoPronta)[];
  aviso: string;
  /** Só cresce: cada foto gravada pede a atualização da tela. */
  gravadas: number;
  /** Total desta leva, para "2 de 3". */
  total: number;
}

// Vive fora das telas: continua enviando enquanto a pessoa navega.
const VAZIO: Estado = { fila: [], falharam: [], aviso: "", gravadas: 0, total: 0 };
let estado = VAZIO;
let trabalhando = false;
const ouvintes = new Set<() => void>();

function mudar(parte: Partial<Estado>) {
  estado = { ...estado, ...parte };
  for (const ouvir of ouvintes) ouvir();
}

async function enviar(foto: Destino & FotoPronta): Promise<string | null> {
  const dados = new FormData();
  dados.set("osId", foto.osId);
  dados.set("id", foto.id);
  dados.set("grande", foto.foto);
  dados.set("miniatura", foto.miniatura);
  try {
    const resposta = await fetch(`/loja/${foto.lojaId}/fotos`, {
      method: "POST",
      body: dados,
      // Conexão pendurada vira falha, com o botão de tentar de novo.
      signal: AbortSignal.timeout(60_000),
    });
    const resultado = (await resposta.json()) as Resultado;
    return resultado.ok ? null : resultado.aviso;
  } catch {
    return "Confira a internet.";
  }
}

async function trabalhar() {
  if (trabalhando) return;
  trabalhando = true;
  for (let foto = estado.fila[0]; foto; foto = estado.fila[0]) {
    const aviso = await enviar(foto);
    // Quem saiu descartou a fila: a resposta atrasada não aparece para o próximo usuário.
    if (!estado.fila.includes(foto)) continue;
    const fila = estado.fila.filter((f) => f !== foto);
    if (aviso === null) mudar({ fila, gravadas: estado.gravadas + 1 });
    else mudar({ fila, aviso, falharam: [...estado.falharam, foto] });
  }
  trabalhando = false;
}

export function enviarFotos(destino: Destino, fotos: FotoPronta[]) {
  if (fotos.length === 0) return;
  mudar({
    fila: [...estado.fila, ...fotos.map((f) => ({ ...destino, ...f }))],
    // Com pendência é a mesma leva; sem, começa outra.
    total: fotos.length + (fotosPorEnviar() > 0 ? estado.total : 0),
  });
  void trabalhar().catch(() => undefined);
}

export function tentarDeNovo() {
  const { falharam } = estado;
  mudar({ falharam: [], aviso: "", fila: [...estado.fila, ...falharam] });
  void trabalhar().catch(() => undefined);
}

export function fotosPorEnviar(): number {
  return estado.fila.length + estado.falharam.length;
}

export function descartarFotos() {
  mudar({ ...VAZIO, gravadas: estado.gravadas });
}

function assinar(ouvir: () => void) {
  ouvintes.add(ouvir);
  return () => { ouvintes.delete(ouvir); };
}

export function useFilaDeFotos(): Estado {
  return useSyncExternalStore(assinar, () => estado, () => VAZIO);
}
