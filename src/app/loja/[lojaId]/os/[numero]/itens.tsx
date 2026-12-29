"use client";
import { useRef, useState } from "react";
import { Icone } from "@/app/_ui/icone";
import { Campo } from "@/app/_ui/campo";
import { useGravacao } from "@/app/_ui/use-gravacao";
import { type Centavos, escreverReais, lerReais } from "@/modules/dinheiro";
import type { TipoItem } from "@/modules/ordem-servico/regras";
import { acaoAdicionarItem, acaoRemoverItem } from "../acoes";

const TIPOS_DE_ITEM: Record<TipoItem, string> = { peca: "Peça", servico: "Serviço" };

export function Itens({
  os,
  itens,
  total,
  podeMudar,
}: {
  os: { lojaId: string; osId: string };
  itens: { id: string; tipo: TipoItem; descricao: string; valor: Centavos }[];
  total: Centavos;
  podeMudar: boolean;
}) {
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState<TipoItem>("peca");
  const [valor, setValor] = useState("");
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [conferir, setConferir] = useState(false);
  const primeiro = useRef<HTMLInputElement>(null);
  const campoValor = useRef<HTMLInputElement>(null);
  const semDescricao = conferir && !descricao.trim() ? "Informe a descrição." : "";
  const semValor = conferir && lerReais(valor) === null ? "Use um valor como 120,00." : "";
  const { gravando, aviso, gravar } = useGravacao();

  function fecharRemocao() {
    setRemovendo(null);
    primeiro.current?.focus();
  }

  return (
    <section>
      <h2>Peças e serviços</h2>
      {itens.length === 0 ? (
        <p className="nota" style={{ marginTop: 8 }}>
          {podeMudar ? "Nada lançado ainda. Some as peças e a mão de obra para montar o valor." : "Nada foi cobrado."}
        </p>
      ) : (
        <table className="tabela itens">
          <thead>
            <tr>
              <th scope="col">Descrição</th>
              <th scope="col" className="tipo">Tipo</th>
              <th scope="col" className="valor">Valor</th>
              {podeMudar && <th scope="col" className="tirar"><span className="so-leitor">Remover</span></th>}
            </tr>
          </thead>
          <tbody>
            {itens.map((item) =>
              removendo === item.id ? (
                <tr key={item.id} onKeyDown={(e) => { if (e.key === "Escape" && !gravando) fecharRemocao(); }}>
                  <th scope="row" colSpan={4}>
                    <div className="remover">
                      <span>Remover {item.descricao}, {escreverReais(item.valor)}?</span>
                      <span className="botoes">
                        <button
                          className="botao pequeno"
                          autoFocus
                          disabled={gravando}
                          onClick={() => {
                            gravar(() => acaoRemoverItem(os.lojaId, item.id), fecharRemocao, fecharRemocao);
                          }}
                        >
                          {gravando ? "Removendo…" : "Remover"}
                        </button>
                        <button className="botao pequeno" disabled={gravando} onClick={fecharRemocao}>
                          Voltar
                        </button>
                      </span>
                    </div>
                  </th>
                </tr>
              ) : (
                <tr key={item.id}>
                  <th scope="row">
                    {item.descricao}
                    <div className="nota tipo-junto">{TIPOS_DE_ITEM[item.tipo]}</div>
                  </th>
                  <td className="tipo">{TIPOS_DE_ITEM[item.tipo]}</td>
                  <td className="valor">{escreverReais(item.valor)}</td>
                  {podeMudar && (
                    <td className="tirar">
                      <button
                        className="botao liso"
                        aria-label={`Remover ${item.descricao}`}
                        disabled={gravando}
                        onClick={() => { setRemovendo(item.id); }}
                      >
                        <Icone nome="xis" />
                      </button>
                    </td>
                  )}
                </tr>
              ),
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="tipo" />
              <td className="valor">{escreverReais(total)}</td>
              {podeMudar && <td />}
            </tr>
          </tfoot>
        </table>
      )}
      {podeMudar && (
        <form
          className="novo-item"
          onSubmit={(e) => {
            e.preventDefault();
            const invalido = !descricao.trim() ? primeiro : lerReais(valor) === null ? campoValor : null;
            setConferir(invalido !== null);
            if (invalido) {
              invalido.current?.focus();
              return;
            }
            gravar(
              () => acaoAdicionarItem(os, { tipo, descricao, valor }),
              () => {
                setDescricao("");
                setValor("");
                primeiro.current?.focus();
              },
              () => { campoValor.current?.focus(); },
            );
          }}
        >
          <Campo rotulo="Descrição" erro={semDescricao}>
            {(a) => <input {...a} ref={primeiro} value={descricao} maxLength={120} autoComplete="off" onChange={(e) => { setDescricao(e.target.value); }} />}
          </Campo>
          <label className="campo">
            <span>Tipo</span>
            <select value={tipo} onChange={(e) => { setTipo(e.target.value === "servico" ? "servico" : "peca"); }}>
              <option value="peca">Peça</option>
              <option value="servico">Serviço</option>
            </select>
          </label>
          <Campo rotulo="Valor (R$)" erro={semValor}>
            {(a) => <input {...a} ref={campoValor} value={valor} inputMode="decimal" placeholder="0,00" autoComplete="off" onChange={(e) => { setValor(e.target.value); }} />}
          </Campo>
          <button className="botao" disabled={gravando}>{gravando ? "Salvando…" : "Adicionar"}</button>
        </form>
      )}
      <p role="alert" className="erro" style={{ marginTop: 6 }}>{aviso}</p>
    </section>
  );
}
