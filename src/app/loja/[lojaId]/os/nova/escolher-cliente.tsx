"use client";
import { useEffect, useRef, useState } from "react";
import { Campo } from "@/app/_ui/campo";
import type { ClienteEncontrado } from "@/modules/clientes";
import { escreverTelefone, lerTelefone } from "@/modules/telefone";
import { acaoBuscarClientes } from "../acoes";

export type ClienteDaOs =
  | { tipo: "novo"; nome: string; telefone: string }
  | { tipo: "cadastrado"; dados: ClienteEncontrado };

type Procura = { estado: "parada" } | { estado: "falhou"; aviso: string } | { estado: "pronta"; achados: ClienteEncontrado[] };

const SEM_CADASTRO =
  "Não foi possível procurar no cadastro. Confira a internet: este cliente talvez já exista.";

export function EscolherCliente({
  lojaId,
  cliente,
  aoMudar,
  erros,
  focarAoAbrir,
}: {
  lojaId: string;
  cliente: ClienteDaOs;
  aoMudar: (cliente: ClienteDaOs) => void;
  erros: { cliente?: string; telefone?: string };
  focarAoAbrir: boolean;
}) {
  const [procura, setProcura] = useState<Procura>({ estado: "parada" });
  const [focar, setFocar] = useState(focarAoAbrir);
  const [emUso, setEmUso] = useState<"nome" | "telefone">("nome");
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ultima = useRef("");
  const campoNome = useRef<HTMLInputElement>(null);
  useEffect(() => () => { clearTimeout(espera.current); }, []);

  function procurar(texto: string) {
    clearTimeout(espera.current);
    ultima.current = texto;
    setProcura({ estado: "parada" });
    if (texto.trim().length < 2) return;
    espera.current = setTimeout(() => {
      acaoBuscarClientes(lojaId, texto).then(
        (r) => {
          if (ultima.current !== texto) return;
          if (r.ok) setProcura({ estado: "pronta", achados: r.valor });
          else setProcura({ estado: "falhou", aviso: r.codigo === "sessao_terminada" ? r.aviso : SEM_CADASTRO });
        },
        () => { if (ultima.current === texto) setProcura({ estado: "falhou", aviso: SEM_CADASTRO }); },
      );
    }, 250);
  }

  if (cliente.tipo === "cadastrado") {
    const { nome, telefone } = cliente.dados;
    return (
      <div>
        <span className="rotulo">Cliente</span>
        <div className="escolhido">
          <span>
            <strong>{nome}</strong> <span className="nota">{telefone && escreverTelefone(telefone)}</span>
          </span>
          <button
            type="button"
            className="botao pequeno"
            autoFocus={focar}
            onClick={() => {
              setFocar(true);
              aoMudar({ tipo: "novo", nome: "", telefone: "" });
            }}
          >
            Trocar
          </button>
        </div>
      </div>
    );
  }

  const achados = procura.estado === "pronta" ? procura.achados : [];
  const digitouTelefone = /^[\d\s()+-]{4,}$/.test(cliente.nome);
  const recado =
    procura.estado === "falhou"
      ? procura.aviso
      : achados.length > 0
        ? "Já é cliente? Escolha acima. Se não, continue preenchendo."
        : digitouTelefone && procura.estado === "pronta"
          ? "Nenhum cliente com este telefone."
          : cliente.nome.trim() && procura.estado === "pronta"
            ? "Cliente novo: será cadastrado com a OS."
            : "Escolha um cliente ou digite um nome novo.";
  const sugestoes = (
    <div className="sugestoes">
      {achados.length > 0 && (
        <ul className="opcoes-cliente" aria-label="Clientes já cadastrados">
          {achados.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  setProcura({ estado: "parada" });
                  ultima.current = "";
                  setFocar(true);
                  aoMudar({ tipo: "cadastrado", dados: c });
                }}
              >
                <strong>{c.nome}</strong>
                <span className="nota">{c.telefone && escreverTelefone(c.telefone)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {recado.startsWith("Nenhum") && lerTelefone(cliente.nome) && (
        <button
          type="button"
          className="botao pequeno"
          onClick={() => {
            aoMudar({ tipo: "novo", nome: "", telefone: cliente.nome });
            campoNome.current?.focus();
          }}
        >
          Usar como telefone de um cliente novo
        </button>
      )}
      <p role="status" className={procura.estado === "falhou" ? "erro" : "nota"}>{recado}</p>
    </div>
  );
  return (
    <>
      <Campo rotulo="Cliente" erro={erros.cliente}>
        {(atributos) => (
          <input
            name="cliente"
            ref={campoNome}
            {...atributos}
            value={cliente.nome}
            autoFocus={focar}
            placeholder="Nome ou telefone"
            autoComplete="off"
            maxLength={120}
            onChange={(e) => {
              setEmUso("nome");
              aoMudar({ ...cliente, nome: e.target.value });
              procurar(e.target.value);
            }}
          />
        )}
      </Campo>
      {emUso === "nome" && sugestoes}
      <Campo rotulo="Telefone com DDD" erro={erros.telefone}>
        {(atributos) => (
          <input
            name="telefone"
            {...atributos}
            type="tel"
            value={cliente.telefone}
            autoComplete="off"
            maxLength={20}
            onChange={(e) => {
              setEmUso("telefone");
              aoMudar({ ...cliente, telefone: e.target.value });
              // Com menos dígitos, metade do cadastro combinaria.
              procurar(e.target.value.replace(/\D/g, "").length >= 8 ? e.target.value : "");
            }}
          />
        )}
      </Campo>
      {emUso === "telefone" && sugestoes}
    </>
  );
}
