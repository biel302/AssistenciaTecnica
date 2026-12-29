export const servidor: string;
export function criarBancoTemporario(): Promise<{
  url: string;
  apagar: () => Promise<unknown>;
}>;
