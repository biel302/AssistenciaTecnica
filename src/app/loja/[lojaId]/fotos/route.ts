import { tentar } from "@/modules/avisos";
import { adicionarFoto } from "@/modules/ordem-servico";

const AVISOS_DE_FOTO: Record<string, string> = {
  sessao_terminada: "Sua sessão terminou. Entre de novo em outra aba e toque em Enviar de novo.",
  desconhecido: "Tente de novo. Se o aparelho já saiu da loja, a OS não aceita mais fotos.",
};

// Rota própria, e não ação do servidor: trocar de tela descarta as ações na fila, e a
// foto precisa chegar mesmo que a pessoa já esteja atendendo o próximo cliente.
export async function POST(pedido: Request, { params }: RouteContext<"/loja/[lojaId]/fotos">) {
  // As ações do servidor conferem a origem sozinhas; aqui é por nossa conta.
  if ((pedido.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  const { lojaId } = await params;
  const resultado = await tentar(async () => {
    const dados = await pedido.formData();
    const [osId, id, grande, miniatura] = ["osId", "id", "grande", "miniatura"].map((c) => dados.get(c));
    if (typeof osId !== "string" || typeof id !== "string") throw new Error("Envio de foto sem id.");
    if (!(grande instanceof File) || !(miniatura instanceof File)) throw new Error("Envio de foto sem arquivo.");
    await adicionarFoto({ lojaId, osId }, { id, grande, miniatura });
  });
  const aviso = resultado.ok ? undefined : AVISOS_DE_FOTO[resultado.codigo];
  return Response.json(aviso ? { ...resultado, aviso } : resultado);
}
