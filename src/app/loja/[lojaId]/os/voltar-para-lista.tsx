"use client";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Espera, Girando } from "@/app/_ui/espera";
import { Icone } from "@/app/_ui/icone";

let ultimaLista: { lojaId: string; endereco: string } | null = null;

/** Depois de abrir uma OS: a busca antiga a esconderia. */
export function esquecerLista() {
  ultimaLista = null;
}

/** Na lista: guarda a busca e o filtro para quem abrir uma OS e voltar. */
export function LembrarLista({ lojaId, busca, filtro }: { lojaId: string; busca: string; filtro: string | null }) {
  useEffect(() => {
    const query = new URLSearchParams({ ...(busca ? { busca } : {}), ...(filtro ? { filtro } : {}) }).toString();
    ultimaLista = { lojaId, endereco: `/loja/${lojaId}/os${query ? `?${query}` : ""}` };
  }, [lojaId, busca, filtro]);
  return null;
}

export function VoltarParaLista({ lojaId }: { lojaId: string }) {
  const router = useRouter();
  const [indo, iniciar] = useTransition();
  return (
    <Link
      className="botao liso voltar"
      href={`/loja/${lojaId}/os`}
      onClick={(e) => {
        if (ultimaLista?.lojaId !== lojaId || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const { endereco } = ultimaLista;
        iniciar(() => { router.push(endereco as Route); });
      }}
    >
      <Icone nome="voltar" />
      Ordens de serviço
      <Girando ativo={indo} />
      <Espera />
    </Link>
  );
}
