import type { ReactNode, Ref } from "react";
import { Icone, type NomeDeIcone } from "./icone";

/** Quanto algo pede atenção: resolver já, ficar de olho, só saber, está certo. */
export type Tom = "alerta" | "atencao" | "info" | "bom";

/** Um assunto por bloco, com o que ele faz escrito embaixo do título. */
export function Bloco({
  titulo,
  icone,
  nota,
  children,
  ref,
}: {
  titulo: string;
  icone: NomeDeIcone;
  nota?: ReactNode;
  children: ReactNode;
  /** Para devolver o foco ao bloco quando um formulário dele fecha. */
  ref?: Ref<HTMLElement>;
}) {
  return (
    <section ref={ref} tabIndex={ref ? -1 : undefined} className="bloco" aria-label={titulo}>
      <div className="titulo">
        <Selo icone={icone} tom="info" />
        <div>
          <h2>{titulo}</h2>
          {nota && <p className="nota">{nota}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function Selo({ icone, tom }: { icone: NomeDeIcone; tom: Tom }) {
  return <span className={`selo t-${tom}`}><Icone nome={icone} tamanho={20} /></span>;
}

const ICONES: Record<Tom, NomeDeIcone> = { alerta: "alerta", atencao: "alerta", info: "dica", bom: "certo" };

export function Aviso({ tom, children }: { tom: Tom; children: ReactNode }) {
  return (
    <div className={`aviso t-${tom}`}>
      <Icone nome={ICONES[tom]} tamanho={20} />
      <div>{children}</div>
    </div>
  );
}

/** Explicação que quem já sabe não precisa ver: fica fechada até alguém pedir. */
export function Ajuda({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="ajuda">
      <summary><Icone nome="dica" />{titulo}</summary>
      <div>{children}</div>
    </details>
  );
}
