"use client";
import { escreverMomentoCurto } from "@/app/_ui/datas";
import { useRef, useState } from "react";
import { LinkGerado, type LinkNovo } from "@/app/_ui/link-gerado";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { Papel } from "@/modules/acesso";
import type { LinkDaEquipe, Membro } from "@/modules/equipe";
import { acaoCancelarLink, acaoConvidar, acaoGerarLinkDeSenha, acaoMudarPapel, acaoRemoverMembro } from "./acoes";

export function Equipe({
  lojaId,
  lojaNome,
  membros,
  links,
}: {
  lojaId: string;
  lojaNome: string;
  membros: Membro[];
  links: LinkDaEquipe[];
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<"papel" | "remover" | null>(null);
  const [gerado, setGerado] = useState<LinkNovo | null>(null);
  const { gravando, aviso, setAviso, gravar } = useGravacao();
  const lista = useRef<HTMLUListElement>(null);
  function fechar() {
    setAviso("");
    setAberto(null);
    setConfirmando(null);
    lista.current?.focus();
  }
  const emAberto = links.filter((l) => l.usadoEm === null);
  const trocadas = links.filter((l) => l.usadoEm !== null);
  return (
    <section tabIndex={-1} aria-label="Equipe">
      <h2>Equipe</h2>
      <p className="nota" style={{ marginTop: 4 }}>
        Funcionário abre OS, recebe e fecha o caixa. Só o dono estorna, dá baixa em dívida, muda os dados da loja e cuida da equipe.
      </p>
      <ul className="movimento" ref={lista} tabIndex={-1} aria-label="Pessoas da equipe">
        {membros.map((m) => (
          <li key={m.usuarioId}>
            <div className="linha">
              <div>
                <strong>{m.nome}</strong>
                <div className="nota">{m.papel === "dono" ? "Dono" : "Funcionário"}</div>
              </div>
              <button
                className="botao pequeno liso"
                aria-expanded={aberto === m.usuarioId}
                aria-label={`Opções de ${m.nome}`}
                disabled={gravando}
                onClick={() => {
                  setAviso("");
                  setConfirmando(null);
                  setAberto(aberto === m.usuarioId ? null : m.usuarioId);
                }}
              >
                Opções
              </button>
            </div>
            {aberto === m.usuarioId && (
              <div className="confirmar" onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}>
                {confirmando ? (
                  <>
                    <p>{consequencia(confirmando, m)}</p>
                    <div className="botoes">
                      <button
                        className="botao principal"
                        autoFocus
                        disabled={gravando}
                        onClick={() => {
                          gravar(
                            () => confirmando === "remover" ? acaoRemoverMembro(lojaId, m.usuarioId) : acaoMudarPapel(lojaId, m.usuarioId, outroPapel(m)),
                            fechar,
                          );
                        }}
                      >
                        {gravando ? "Salvando…" : confirmando === "remover" ? "Remover da equipe" : nomeDaTroca(m)}
                      </button>
                      <button className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
                    </div>
                  </>
                ) : (
                  <div className="botoes">
                    <button className="botao" autoFocus disabled={gravando} onClick={() => { setConfirmando("papel"); }}>{nomeDaTroca(m)}</button>
                    {m.papel === "funcionario" && (
                      <button
                        className="botao"
                        disabled={gravando}
                        onClick={() => {
                          gravar(async () => {
                            const link = await acaoGerarLinkDeSenha(lojaId, m.usuarioId);
                            if (link.ok) setGerado({ tipo: "senha", token: link.valor, pessoa: m.nome });
                            return link;
                          }, () => { setAberto(null); });
                        }}
                      >
                        Link para senha nova
                      </button>
                    )}
                    <button className="botao" disabled={gravando} onClick={() => { setConfirmando("remover"); }}>Remover da equipe</button>
                  </div>
                )}
                <p role="alert" className="erro">{aviso}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
      {emAberto.length > 0 && (
        <>
          <h3>Links esperando uso</h3>
          <ul className="movimento">
            {emAberto.map((l) => (
              <li key={l.id}>
                <div className="linha">
                  <div>
                    {l.para === null ? "Convite para a equipe" : `Senha nova de ${l.para}`}
                    <div className="nota">Criado por {l.por}, vale até {escreverMomentoCurto(l.expiraEm)}</div>
                  </div>
                  <button className="botao pequeno liso" disabled={gravando} onClick={() => { gravar(() => acaoCancelarLink(l.id), () => { setGerado(null); }); }}>
                    Cancelar<span className="so-leitor"> {l.para === null ? "convite" : `link de ${l.para}`}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {aberto === null && <p role="alert" className="erro">{aviso}</p>}
      {gerado ? (
        <LinkGerado
          link={gerado}
          aoFechar={() => { setGerado(null); lista.current?.focus(); }}
        />
      ) : (
        <button
          className="botao principal"
          style={{ marginTop: 16 }}
          disabled={gravando}
          onClick={() => {
            gravar(async () => {
              const convite = await acaoConvidar(lojaId);
              if (convite.ok) setGerado({ tipo: "equipe", token: convite.valor, loja: lojaNome });
              return convite;
            });
          }}
        >
          Convidar para a equipe
        </button>
      )}
      {trocadas.map((l) => (
        <p key={l.id} className="nota" style={{ marginTop: 8 }}>
          A senha de {l.para} foi trocada em {l.usadoEm && escreverMomentoCurto(l.usadoEm)} por um link criado por {l.por}.
        </p>
      ))}
    </section>
  );
}

const outroPapel = (m: Membro): Papel => (m.papel === "dono" ? "funcionario" : "dono");
const nomeDaTroca = (m: Membro) => (m.papel === "dono" ? "Tornar funcionário" : "Tornar dono");

function consequencia(acao: "papel" | "remover", m: Membro): string {
  if (acao === "remover") return `${m.nome} perde o acesso à loja agora. O nome continua no histórico do que já fez.`;
  return m.papel === "dono"
    ? `${m.nome} deixa de estornar, dar baixa em dívida, mudar os dados da loja e cuidar da equipe. Outro dono pode desfazer.`
    : `${m.nome} vai poder estornar, dar baixa em dívida, mudar os dados da loja e cuidar da equipe, inclusive remover outros donos.`;
}
