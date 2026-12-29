import type { TestProject } from "vitest/node";
import { criarBancoTemporario } from "../../scripts/banco-temporario.mjs";

declare module "vitest" {
  export interface ProvidedContext {
    bancoUrl: string;
  }
}

export default async function preparar(projeto: TestProject) {
  const banco = await criarBancoTemporario();
  projeto.provide("bancoUrl", banco.url);
  return banco.apagar;
}
