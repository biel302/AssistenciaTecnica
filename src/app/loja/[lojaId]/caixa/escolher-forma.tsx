import { FORMAS, type FormaPagamento } from "@/modules/caixa/regras";
import { NOMES_DAS_FORMAS } from "./nomes";

export function EscolherForma({ valor, mudar }: { valor: FormaPagamento; mudar: (forma: FormaPagamento) => void }) {
  return (
    <label className="campo">
      <span>Forma</span>
      <select
        value={valor}
        onChange={(e) => {
          const forma = FORMAS.find((f) => f === e.target.value);
          if (forma) mudar(forma);
        }}
      >
        {FORMAS.map((f) => <option key={f} value={f}>{NOMES_DAS_FORMAS[f]}</option>)}
      </select>
    </label>
  );
}
