"use client";
import { escreverMomentoCurto } from "@/app/_ui/datas";
import { useRef, useState } from "react";
import { Ajuda, Bloco } from "@/app/_ui/bloco";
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
  const area = useRef<HTMLElement>(null);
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
    <Bloco ref={area} titulo="Equipe" icone="equipe" nota="Quem pode entrar no sistema desta loja.">
      <ul className="movimento" ref={lista} tabIndex={-1} aria-label="Pessoas da equipe">
        {membros.map((m) => (
          <li key={m.usuarioId}>
            <div className="linha">
              <div>
                <strong>{m.nome}</strong> <span className={`etiqueta ${m.papel}`}>{m.papel === "dono" ? "Dono" : "Funcionário"}</span>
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
      {trocadas.length > 0 && (
        <Ajuda titulo={`Senhas trocadas por link (${trocadas.length})`}>
          {trocadas.map((l) => (
            <p key={l.id}>
              A senha de {l.para} foi trocada em {l.usadoEm && escreverMomentoCurto(l.usadoEm)} por um link criado por {l.por}.
            </p>
          ))}
        </Ajuda>
      )}
      <Ajuda titulo="O que cada um pode fazer">
        <p><strong>Funcionário:</strong> abre e atualiza OS, cadastra clientes, recebe, lança no caixa e fecha o caixa.</p>
        <p><strong>Dono:</strong> tudo isso e mais: estorna, dá baixa em dívida, muda os dados da loja e cuida da equipe.</p>
        <p>Quem entra por convite começa como funcionário. Para mudar, toque em “Opções” ao lado do nome.</p>
        <p>Quem sai da equipe perde o acesso na hora, e o nome continua no histórico do que fez.</p>
      </Ajuda>
    </Bloco>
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
