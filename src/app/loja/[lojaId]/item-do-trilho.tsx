"use client";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Espera } from "@/app/_ui/espera";
import { Icone, type NomeDeIcone } from "@/app/_ui/icone";

export function ItemDoTrilho<R extends string>({ href, icone, nome, curto = nome, exato = false }: { href: Route<R>; icone: NomeDeIcone; nome: string; curto?: string; exato?: boolean }) {
  const atual = usePathname();
  const aqui = atual === href || (!exato && atual.startsWith(`${href}/`));
  return (
    <Link href={href} aria-label={nome} aria-current={aqui ? "true" : undefined}>
      <Icone nome={icone} tamanho={20} />
      <span className="longo">{nome}</span>
      <span className="curto">{curto}</span>
      <Espera />
    </Link>
  );
}
