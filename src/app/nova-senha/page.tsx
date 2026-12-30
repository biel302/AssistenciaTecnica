import type { Metadata } from "next";
import { CriarSenha } from "./criar-senha";

export const metadata: Metadata = { title: "Senha nova", robots: { index: false } };

export default function NovaSenha() {
  return <main className="entrada"><CriarSenha /></main>;
}
