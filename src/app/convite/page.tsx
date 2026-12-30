import type { Metadata } from "next";
import { meuEmail } from "@/modules/acesso";
import { UsarConvite } from "./usar-convite";

export const metadata: Metadata = { title: "Convite", robots: { index: false } };

export default async function Convite() {
  return (
    <main className="entrada">
      <UsarConvite conectado={await meuEmail()} />
    </main>
  );
}
