"use client";
import { escreverMomentoCurto } from "@/app/_ui/datas";
import { useRef, useState } from "react";
import { Ajuda, Bloco } from "@/app/_ui/bloco";
import { LinkGerado, type LinkNovo } from "@/app/_ui/link-gerado";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { cuidaDe, PAPEIS, type Papel, papelPode } from "@/modules/acesso/papeis";
import type { LinkDaEquipe, Membro } from "@/modules/equipe";
import { acaoCancelarLink, acaoConvidar, acaoGerarLinkDeSenha, acaoMudarPapel, acaoRemoverMembro } from "./acoes";
import { EscolherPapel, FAZEM, NOMES_DOS_PAPEIS } from "./papeis";

export function Equipe({
  lojaId,
  lojaNome,
  eu,
  membros,
  links,
}: {
  lojaId: string;
  lojaNome: string;
  /** O papel de quem está olhando. */
  eu: Papel;
  membros: Membro[];
  links: LinkDaEquipe[];
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<Papel | "remover" | null>(null);
  const [feito, setFeito] = useState("");
  const [convidando, setConvidando] = useState<Papel | null>(null);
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
  function fecharConvite() {
    setAviso("");
    setConvidando(null);
    area.current?.focus();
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
                <strong>{m.nome}</strong> <span className={`etiqueta ${m.papel}`}>{NOMES_DOS_PAPEIS[m.papel]}</span>
              </div>
              {cuidaDe(eu, m.papel) && <button
                className="botao pequeno liso"
                aria-expanded={aberto === m.usuarioId}
                aria-label={`Opções de ${m.nome}`}
                disabled={gravando}
                onClick={() => {
                  setAviso("");
                  setFeito("");
                  setConfirmando(null);
                  setConvidando(null);
                  setAberto(aberto === m.usuarioId ? null : m.usuarioId);
                }}
              >
                Opções
              </button>}
            </div>
            {aberto === m.usuarioId && (
              <div className="confirmar" onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}>
                {confirmando ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      gravar(
                        () => confirmando === "remover" ? acaoRemoverMembro(lojaId, m.usuarioId) : acaoMudarPapel(lojaId, m.usuarioId, confirmando),
                        () => {
                          setFeito(confirmando === "remover" ? `${m.nome} saiu da equipe.` : `${m.nome} agora é ${NOMES_DOS_PAPEIS[confirmando].toLowerCase()}.`);
                          fechar();
                        },
                      );
                    }}
                  >
                    {confirmando !== "remover" && (
                      <EscolherPapel pergunta={`Qual vai ser o papel de ${m.nome}?`} opcoes={[...PAPEIS]} valor={confirmando} mudar={setConfirmando} />
                    )}
                    <p role="status" style={{ marginTop: 12 }}>{consequencia(confirmando, m)}</p>
                    <div className="botoes">
                      <button className="botao principal" autoFocus={confirmando === "remover"} disabled={gravando || confirmando === m.papel}>
                        {gravando ? "Salvando…" : confirmando === "remover" ? "Remover da equipe" : confirmando === m.papel ? "Escolha outro papel" : `Tornar ${NOMES_DOS_PAPEIS[confirmando].toLowerCase()}`}
                      </button>
                      <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
                    </div>
                  </form>
                ) : (
                  <div className="botoes">
                    {papelPode(eu, "loja") && (
                      <button className="botao" autoFocus disabled={gravando} onClick={() => { setConfirmando(m.papel); }}>Mudar o papel</button>
                    )}
                    {papelPode(eu, "loja") && m.papel !== "dono" && (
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
                    <button className="botao" autoFocus={!papelPode(eu, "loja")} disabled={gravando} onClick={() => { setConfirmando("remover"); }}>Remover da equipe</button>
                  </div>
                )}
                <p role="alert" className="erro">{aviso}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p role="status" className="nota">{feito}</p>
      {emAberto.length > 0 && (
        <>
          <h3>Links esperando uso</h3>
          <ul className="movimento">
            {emAberto.map((l) => (
              <li key={l.id}>
                <div className="linha">
                  <div>
                    {l.papel ? `Convite para ${NOMES_DOS_PAPEIS[l.papel].toLowerCase()}` : `Senha nova de ${l.para}`}
                    <div className="nota">Criado por {l.por}, vale até {escreverMomentoCurto(l.expiraEm)}</div>
                  </div>
                  <button className="botao pequeno liso" disabled={gravando} onClick={() => { gravar(() => acaoCancelarLink(l.id), () => { setGerado(null); }); }}>
                    Cancelar<span className="so-leitor"> {l.papel ? `convite para ${NOMES_DOS_PAPEIS[l.papel].toLowerCase()}` : `link de ${l.para}`}</span>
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
      ) : convidando ? (
        <form
          className="corrigir pilha"
          onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fecharConvite(); }}
          onSubmit={(e) => {
            e.preventDefault();
            gravar(async () => {
              const convite = await acaoConvidar(lojaId, convidando);
              if (convite.ok) {
                setGerado({ tipo: "equipe", token: convite.valor, loja: lojaNome, papel: NOMES_DOS_PAPEIS[convidando].toLowerCase() });
                setConvidando(null);
              }
              return convite;
            });
          }}
        >
          <EscolherPapel pergunta="Com que papel a pessoa entra?" opcoes={PAPEIS.filter((p) => p !== "dono" && cuidaDe(eu, p))} valor={convidando} mudar={setConvidando} />
          <div className="botoes">
            <button className="botao principal" disabled={gravando}>{gravando ? "Criando…" : "Criar convite"}</button>
            <button type="button" className="botao" disabled={gravando} onClick={fecharConvite}>Voltar</button>
          </div>
        </form>
      ) : (
        <button className="botao principal" style={{ marginTop: 16 }} disabled={gravando} onClick={() => { setAviso(""); setAberto(null); setConvidando("atendente"); }}>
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
        <dl className="legenda curta">
          {PAPEIS.map((p) => (
            <div key={p}><dt><span className={`etiqueta ${p}`}>{NOMES_DOS_PAPEIS[p]}</span></dt><dd>{FAZEM[p]}</dd></div>
          ))}
        </dl>
        <p>O papel é escolhido no convite. Depois, só o dono muda, em “Opções” ao lado do nome.</p>
        <p>Quem sai da equipe perde o acesso na hora, e o nome continua no histórico do que fez.</p>
      </Ajuda>
    </Bloco>
  );
}

function consequencia(acao: Papel | "remover", m: Membro): string {
  if (acao === "remover") return `${m.nome} perde o acesso à loja agora. O nome continua no histórico do que já fez.`;
  if (acao === m.papel) return "";
  if (acao === "dono") {
    return `${m.nome} vai poder estornar, dar baixa em dívida, mudar os dados da loja e cuidar da equipe, inclusive remover outros donos.`;
  }
  return `${m.nome} passa a ser ${NOMES_DOS_PAPEIS[acao].toLowerCase()} agora.${m.papel === "dono" ? " O que é só do dono deixa de poder; outro dono pode desfazer." : ""}`;
}
