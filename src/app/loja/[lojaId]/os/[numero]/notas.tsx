"use client";
import { useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import type { TipoNota } from "@/modules/ordem-servico/regras";
import { acaoRegistrarNota, acaoRemoverNota } from "../acoes";

const TIPOS_DE_NOTA: Record<TipoNota, string> = { servico: "Serviço (NFS-e)", produto: "Peças (NF-e ou NFC-e)" };

/** As notas são emitidas fora daqui; a OS guarda onde achá-las. */
export function Notas({ os, notas }: { os: { lojaId: string; osId: string }; notas: { id: string; tipo: TipoNota; numero: string; link: string | null }[] }) {
  const [aberto, setAberto] = useState(false);
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoNota>("servico");
  const [numero, setNumero] = useState("");
  const [link, setLink] = useState("");
  const { gravando, aviso, erroDe, setAviso, gravar } = useGravacao();
  const area = useRef<HTMLElement>(null);
  function fechar() {
    setAviso("");
    setNumero("");
    setLink("");
    setAberto(false);
    setRemovendo(null);
    area.current?.focus();
  }
  return (
    <section ref={area} tabIndex={-1} aria-label="Nota fiscal" onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fechar(); }}>
      <h2>Nota fiscal</h2>
      {notas.length === 0 && <p className="nota" style={{ marginTop: 8 }}>Este sistema não emite nota. Emita no portal da prefeitura ou com o contador e anote o número aqui.</p>}
      {notas.length > 0 && (
        <ul className="movimento">
          {notas.map((n) => (
            <li key={n.id}>
              <div className="linha">
                <div>
                  <strong>{n.link ? <a href={n.link} target="_blank" rel="noopener noreferrer">{n.numero}</a> : n.numero}</strong>
                  <div className="nota">{TIPOS_DE_NOTA[n.tipo]}</div>
                </div>
                {removendo === n.id ? (
                  <span className="botoes">
                    <button className="botao pequeno" autoFocus disabled={gravando} onClick={() => { gravar(() => acaoRemoverNota(os.lojaId, n.id), fechar); }}>
                      {gravando ? "Removendo…" : "Remover daqui"}
                    </button>
                    <button className="botao pequeno" disabled={gravando} onClick={fechar}>Voltar</button>
                  </span>
                ) : (
                  <button className="botao pequeno liso" disabled={gravando} aria-label={`Remover a nota ${n.numero}`} onClick={() => { setAviso(""); setRemovendo(n.id); }}>Remover</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!aberto ? (
        <button className="botao pequeno" style={{ marginTop: 12 }} onClick={() => { setAviso(""); setAberto(true); }}>Anotar nota emitida</button>
      ) : (
        <form
          className="corrigir pilha"
          onSubmit={(e) => {
            e.preventDefault();
            gravar(() => acaoRegistrarNota(os, { tipo, numero, link }), fechar);
          }}
        >
          <div role="group" aria-label="Tipo da nota" className="botoes">
            {(Object.keys(TIPOS_DE_NOTA) as TipoNota[]).map((t) => (
              <button key={t} type="button" className="botao" aria-pressed={t === tipo} onClick={() => { setTipo(t); }}>{TIPOS_DE_NOTA[t]}</button>
            ))}
          </div>
          <Campo rotulo="Número ou chave da nota" erro={erroDe("nota_sem_numero", "nota_ja_registrada")}>
            {(a) => <input {...a} autoFocus required maxLength={60} autoComplete="off" value={numero} onChange={(e) => { setNumero(e.target.value); }} />}
          </Campo>
          <Campo rotulo="Link da nota" erro={erroDe("link_da_nota")} dica="Opcional. Cole o endereço que começa com https://.">
            {(a) => <input {...a} type="url" maxLength={500} autoComplete="off" value={link} onChange={(e) => { setLink(e.target.value); }} />}
          </Campo>
          <p role="alert" className="erro">{aviso}</p>
          <div className="botoes">
            <button className="botao principal" disabled={gravando}>{gravando ? "Salvando…" : "Salvar"}</button>
            <button type="button" className="botao" disabled={gravando} onClick={fechar}>Voltar</button>
          </div>
        </form>
      )}
      {!aberto && <p role="alert" className="erro">{aviso}</p>}
    </section>
  );
}
