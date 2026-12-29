"use server";
import { redirect } from "next/navigation";
import { criarLoja, entrar, sair } from "@/modules/acesso";
import { tentar } from "@/modules/avisos";

function texto(dados: FormData, campo: string): string {
  const valor = dados.get(campo);
  return typeof valor === "string" ? valor.trim() : "";
}

export async function acaoEntrar(_: string, dados: FormData): Promise<string> {
  const senha = dados.get("senha");
  const resultado = await tentar(() =>
    entrar(texto(dados, "email"), typeof senha === "string" ? senha : ""),
  );
  if (!resultado.ok) return "Não foi possível entrar agora. Tente de novo em instantes.";
  if (!resultado.valor) return "E-mail ou senha não conferem.";
  redirect("/");
}

export async function acaoSair(): Promise<void> {
  await sair();
  redirect("/entrar");
}

export async function acaoCriarLoja(_: string, dados: FormData): Promise<string> {
  const resultado = await tentar(() => criarLoja(texto(dados, "loja"), texto(dados, "nome")));
  if (!resultado.ok) return resultado.aviso;
  redirect("/");
}
