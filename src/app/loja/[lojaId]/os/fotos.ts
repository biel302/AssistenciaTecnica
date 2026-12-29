export interface FotoPronta {
  id: string;
  foto: File;
  miniatura: File;
}

/** Reduz a foto no próprio aparelho: envio rápido no 4G e sem os dados de localização. */
async function prepararFoto(arquivo: File): Promise<FotoPronta> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  try {
    return { id: crypto.randomUUID(), foto: await reduzir(imagem, 1600, 0.8), miniatura: await reduzir(imagem, 320, 0.7) };
  } finally {
    imagem.close();
  }
}

/** Uma por vez: dez fotos de câmera abertas juntas derrubam um celular simples. */
export async function prepararFotos(arquivos: File[]): Promise<{ prontas: FotoPronta[]; aviso: string }> {
  const prontas: FotoPronta[] = [];
  let aviso = "";
  for (const arquivo of arquivos) {
    try {
      prontas.push(await prepararFoto(arquivo));
    } catch {
      aviso = "Não foi possível ler uma das fotos. Tente tirar de novo ou usar outra.";
    }
  }
  return { prontas, aviso };
}

async function reduzir(imagem: ImageBitmap, ladoMaximo: number, qualidade: number): Promise<File> {
  const escala = Math.min(1, ladoMaximo / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(imagem.width * escala));
  tela.height = Math.max(1, Math.round(imagem.height * escala));
  tela.getContext("2d")?.drawImage(imagem, 0, 0, tela.width, tela.height);
  const blob = await new Promise<Blob | null>((pronto) => { tela.toBlob(pronto, "image/jpeg", qualidade); });
  if (!blob) throw new Error("O navegador não conseguiu ler a foto.");
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}

