"use client";
import { diaDoMomento, escreverDia, escreverMomentoCurto } from "@/app/_ui/datas";
import { useRef, useState } from "react";
import { Bloco } from "@/app/_ui/bloco";
import { LinkGerado, type LinkNovo } from "@/app/_ui/link-gerado";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { LojaCadastrada } from "@/modules/administracao";
import { acaoCancelarConvite, acaoConvidarLoja, acaoSenhaDoDono } from "./acoes";

export function ConvidarLojas({ convites }: { convites: { id: string; expiraEm: string }[] }) {
  const [gerado, setGerado] = useState<LinkNovo | null>(null);
  const { gravando, aviso, gravar } = useGravacao();
  const area = useRef<HTMLElement>(null);
  return (
    <>
      <Bloco ref={area} titulo="Liberar uma loja nova" icone="mais">
        <ol className="passos numerados">
          <li><div><strong>Crie o convite</strong><div className="nota">Um para cada loja. Vale por 7 dias.</div></div></li>
          <li><div><strong>Envie para o dono</strong><div className="nota">Pelo WhatsApp, por exemplo.</div></div></li>
          <li><div><strong>Ele faz o resto</strong><div className="nota">Cria a própria senha, cadastra a loja e já pode usar.</div></div></li>
        </ol>
        {gerado ? (
          <LinkGerado link={gerado} aoFechar={() => { setGerado(null); area.current?.focus(); }} />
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
      </Bloco>
      {convites.length > 0 && (
        <Bloco titulo={`Convites esperando uso (${convites.length})`} icone="relogio" nota="Ainda não foram usados. Se enviou para a pessoa errada, cancele.">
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
        </Bloco>
      )}
    </>
  );
}

export function LojasCadastradas({ lojas }: { lojas: LojaCadastrada[] }) {
  const [gerado, setGerado] = useState<LinkNovo | null>(null);
  const { gravando, aviso, gravar } = useGravacao();
  const area = useRef<HTMLElement>(null);
  return (
    <Bloco ref={area} titulo={`Lojas (${lojas.length})`} icone="loja" nota="Se um dono esquecer a senha, crie um link para ele. Confirme antes que é mesmo a pessoa.">
      <p role="alert" className="erro">{aviso}</p>
      {gerado && <LinkGerado link={gerado} aoFechar={() => { setGerado(null); area.current?.focus(); }} />}
      <ul className="movimento">
        {lojas.map((l) => (
          <li key={l.id}>
            <strong>{l.nome}</strong> <span className="nota">desde {escreverDia(diaDoMomento(l.criadaEm))}</span>
            {l.donos.map((d) => (
              <div key={d.id} className="linha">
                <div><span className="etiqueta dono">Dono</span> {d.nome}</div>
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
    </Bloco>
  );
}
