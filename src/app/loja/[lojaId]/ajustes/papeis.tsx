import type { Papel } from "@/modules/acesso/papeis";

export const NOMES_DOS_PAPEIS: Record<Papel, string> = { dono: "Dono", gerente: "Gerente", atendente: "Atendente", tecnico: "Técnico" };

export const FAZEM: Record<Papel, string> = {
  dono: "Faz tudo. Só ele muda os dados da loja, escolhe o papel de cada pessoa e gera link de senha nova.",
  gerente: "Atende, conserta e cuida do caixa. Também estorna, dá baixa em dívida e convida ou remove atendentes e técnicos.",
  atendente: "Abre, conserta e entrega OS, cadastra clientes, recebe e cuida do caixa. Não estorna nem mexe na equipe.",
  tecnico: "Atualiza a situação, o checklist, as fotos, as peças e os serviços das OS. Não vê o caixa nem os pagamentos.",
};

export function EscolherPapel({ pergunta, opcoes, valor, mudar }: { pergunta: string; opcoes: Papel[]; valor: Papel; mudar: (papel: Papel) => void }) {
  return (
    <fieldset className="opcoes">
      <legend>{pergunta}</legend>
      {opcoes.map((p) => (
        <label key={p}>
          <input type="radio" name="papel" autoFocus={p === valor} checked={p === valor} onChange={() => { mudar(p); }} />
          <span><strong>{NOMES_DOS_PAPEIS[p]}</strong><span className="nota">{FAZEM[p]}</span></span>
        </label>
      ))}
    </fieldset>
  );
}
