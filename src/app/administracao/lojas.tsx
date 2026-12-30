"use client";
import { diaDoMomento, escreverDia, escreverMomentoCurto } from "@/app/_ui/datas";
import { useRef, useState } from "react";
import { LinkGerado, type LinkNovo } from "@/app/_ui/link-gerado";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { LojaCadastrada } from "@/modules/administracao";
import { acaoCancelarConvite, acaoConvidarLoja, acaoSenhaDoDono } from "./acoes";

export function Lojas({ lojas, convites }: { lojas: LojaCadastrada[]; convites: { id: string; expiraEm: string }[] }) {
  const [gerado, setGerado] = useState<LinkNovo | null>(null);
  const { gravando, aviso, gravar } = useGravacao();
  const area = useRef<HTMLElement>(null);
  return (
    <section ref={area} tabIndex={-1} aria-label="Lojas" style={{ marginTop: 24, maxWidth: 720 }}>
      {gerado ? (
        <LinkGerado
          link={gerado}
          aoFechar={() => { setGerado(null); area.current?.focus(); }}
        />
      ) : (
        <button
          className="botao principal"
          disabled={gravando}
          onClick={() => {
            gravar(async () => {
              const convite = await acaoConvidarLoja();
              if (convite.ok) setGerado({ tipo: "loja_nova", token: convite.valor });
              return convite;
            });
          }}
        >
          Convidar uma loja nova
        </button>
      )}
      <p role="alert" className="erro">{aviso}</p>
      {convites.length > 0 && (
        <>
          <h2 style={{ marginTop: 28 }}>Convites esperando uso</h2>
          <ul className="movimento">
            {convites.map((c) => (
              <li key={c.id}>
                <div className="linha">
                  <div>Convite para loja nova<div className="nota">Vale até {escreverMomentoCurto(c.expiraEm)}</div></div>
                  <button className="botao pequeno liso" disabled={gravando} onClick={() => { gravar(() => acaoCancelarConvite(c.id), () => { setGerado(null); }); }}>
                    Cancelar<span className="so-leitor"> convite</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 style={{ marginTop: 28 }}>Lojas ({lojas.length})</h2>
      <ul className="movimento">
        {lojas.map((l) => (
          <li key={l.id}>
            <strong>{l.nome}</strong> <span className="nota">desde {escreverDia(diaDoMomento(l.criadaEm))}</span>
            {l.donos.map((d) => (
              <div key={d.id} className="linha">
                <div className="nota">Dono: {d.nome}</div>
                <button
                  className="botao pequeno liso"
                  disabled={gravando}
                  onClick={() => {
                    gravar(async () => {
                      const link = await acaoSenhaDoDono(l.id, d.id);
                      if (link.ok) setGerado({ tipo: "senha", token: link.valor, pessoa: d.nome });
                      return link;
                    });
                  }}
                >
                  Link para senha nova<span className="so-leitor"> de {d.nome}</span>
                </button>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
