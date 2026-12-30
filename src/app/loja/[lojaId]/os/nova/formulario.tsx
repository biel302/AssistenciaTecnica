"use client";
import { hoje } from "@/app/_ui/datas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Campo } from "@/app/_ui/campo";
import { Icone } from "@/app/_ui/icone";
import type { ClienteEncontrado } from "@/modules/clientes";
import { lerTelefone, TELEFONE_INVALIDO } from "@/modules/telefone";
import type { ResultadoTeste, TipoAparelho } from "@/modules/ordem-servico/regras";
import { acaoAbrirOs } from "../acoes";
import { Checklist, testados } from "../checklist";
import { EscolherFotos } from "../escolher-fotos";
import { Foto } from "../foto";
import { type FotoPronta, prepararFotos } from "../fotos";
import { DICA_DA_SENHA, TIPOS } from "../nomes";
import { EscolherCliente } from "./escolher-cliente";
import { enviarFotos } from "../../fotos/fila";
import { esquecerLista } from "../voltar-para-lista";
import { apagarRascunho, guardarRascunho, lerRascunho, type Rascunho } from "./rascunho";

interface Props {
  lojaId: string;
  modelos: Record<TipoAparelho, string[]>;
  /** Quem veio da ficha de um cliente já chega com ele escolhido. */
  cliente: ClienteEncontrado | null;
}

type CampoComErro = "cliente" | "telefone" | "modelo" | "relato" | "prazo";

const novo = (cliente: ClienteEncontrado | null): Rascunho => ({
  id: crypto.randomUUID(),
  cliente: cliente ? { tipo: "cadastrado", dados: cliente } : { tipo: "novo", nome: "", telefone: "" },
  tipo: "celular",
  modelo: "",
  relato: "",
  numeroSerie: "",
  acessorios: "",
  prazo: "",
  testes: {},
});

const semAssinatura = () => () => undefined;

/** Um rascunho por cliente escolhido: vir da ficha de um não mexe no que se digitava para outro. */
function chaveDoRascunho({ lojaId, cliente }: Pick<Props, "lojaId" | "cliente">): string {
  return cliente ? `${lojaId}:${cliente.id}` : lojaId;
}

/** Lê o rascunho uma vez por visita: depois disso, quem manda é o formulário. */
function criarLeitor(chave: string) {
  let lido: Rascunho | null | undefined;
  return () => (lido === undefined ? (lido = lerRascunho(chave)) : lido);
}

/**
 * O rascunho só existe no navegador. Se houver um, o formulário nasce de novo com ele; se
 * não, segue o que veio do servidor, sem perder o que já foi digitado durante a carga.
 */
export function FormularioNovaOs(props: Props) {
  const [ler] = useState(() => criarLeitor(chaveDoRascunho(props)));
  const guardado = useSyncExternalStore(semAssinatura, ler, () => null);
  const [vez, setVez] = useState(0);
  return (
    <Formulario
      key={vez === 0 && guardado ? "rascunho" : vez}
      {...props}
      lerGuardado={ler}
      guardado={vez === 0 ? guardado : null}
      recomecou={vez > 0}
      aoRecomecar={() => {
        apagarRascunho(chaveDoRascunho(props));
        setVez(vez + 1);
      }}
    />
  );
}

function faltas({ cliente, modelo, relato, prazo }: Rascunho): Partial<Record<CampoComErro, string>> {
  return {
    ...(cliente.tipo === "novo" && !/\p{L}/u.test(cliente.nome) && { cliente: "Informe o nome do cliente." }),
    ...(cliente.tipo === "novo" &&
      cliente.telefone.trim() &&
      !lerTelefone(cliente.telefone) && { telefone: TELEFONE_INVALIDO }),
    ...(!modelo.trim() && { modelo: "Informe a marca e o modelo." }),
    ...(!relato.trim() && { relato: "Informe o que o cliente relatou." }),
    ...(prazo && prazo < hoje() && { prazo: "Este dia já passou." }),
  };
}

function Formulario({ lojaId, modelos, cliente: escolhido, lerGuardado, guardado, recomecou, aoRecomecar }: Props & { lerGuardado: () => Rascunho | null; guardado: Rascunho | null; recomecou: boolean; aoRecomecar: () => void }) {
  const router = useRouter();
  const rascunho = chaveDoRascunho({ lojaId, cliente: escolhido });
  const [dados, setDados] = useState(() => guardado ?? novo(escolhido));
  const [recuperado, setRecuperado] = useState(guardado !== null);
  const [fotos, setFotos] = useState<(FotoPronta & { previa: string })[]>([]);
  // Fora do rascunho, que fica guardado no navegador.
  const [senha, setSenha] = useState("");
  const [conferir, setConferir] = useState(false);
  const [aviso, setAviso] = useState("");
  /** A OS que uma tentativa sem resposta já tinha gravado, com dados diferentes destes. */
  const [jaAberta, setJaAberta] = useState<number | null>(null);
  const [salvando, iniciar] = useTransition();
  const formulario = useRef<HTMLFormElement>(null);
  const verOs = useRef<HTMLAnchorElement>(null);
  useEffect(() => { if (jaAberta !== null) verOs.current?.focus(); }, [jaAberta]);

  const { cliente, tipo, modelo, relato, numeroSerie, acessorios, prazo } = dados;
  const erros = conferir ? faltas(dados) : {};
  const testes = modelos[tipo].map((item) => ({
    item,
    resultado: dados.testes[tipo]?.[item] ?? ("nao_testado" as const),
  }));

  function mudar(parte: Partial<Rascunho>) {
    setAviso("");
    setJaAberta(null);
    const atual = { ...dados, ...parte };
    setDados(atual);
    guardarRascunho(rascunho, atual);
  }

  // O React não vê o que foi digitado antes de a página terminar de carregar.
  const adotarDigitado = useEffectEvent(() => {
    if (!formulario.current) return;
    const campos = new FormData(formulario.current);
    const ler = (campo: string) => {
      const valor = campos.get(campo);
      return typeof valor === "string" ? valor : "";
    };
    if (ler("senha")) setSenha(ler("senha"));
    const nome = ler("cliente");
    const telefone = ler("telefone");
    const textos = {
      modelo: ler("modelo"),
      relato: ler("relato"),
      numeroSerie: ler("numeroSerie"),
      acessorios: ler("acessorios"),
      prazo: ler("prazo"),
    };
    // Um rascunho guardado vale mais do que as primeiras letras digitadas agora.
    if (lerGuardado() === null && [nome, telefone, ...Object.values(textos)].some(Boolean)) {
      mudar({ ...textos, ...(cliente.tipo === "novo" && { cliente: { tipo: "novo", nome, telefone } }) });
    }
  });
  useEffect(() => { adotarDigitado(); }, []);

  // O rascunho guarda o texto; as fotos, não.
  const temFotos = fotos.length > 0 && !salvando;
  useEffect(() => {
    if (!temFotos) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", avisar);
    return () => { window.removeEventListener("beforeunload", avisar); };
  }, [temFotos]);

  async function escolherFotos(arquivos: File[]) {
    setAviso("");
    const { prontas, aviso: ilegivel } = await prepararFotos(arquivos);
    setAviso(ilegivel);
    setFotos((atuais) => [...atuais, ...prontas.map((f) => ({ ...f, previa: URL.createObjectURL(f.miniatura) }))]);
  }

  function salvar(id = dados.id) {
    if (Object.keys(faltas(dados)).length > 0) {
      setConferir(true);
      // Depois que os campos com erro forem marcados na tela.
      requestAnimationFrame(() => {
        formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      });
      return;
    }
    setAviso("");
    setJaAberta(null);
    iniciar(async () => {
      try {
        const aberta = await acaoAbrirOs({
          id,
          lojaId,
          cliente: cliente.tipo === "cadastrado" ? { id: cliente.dados.id } : cliente,
          tipoAparelho: tipo,
          modelo,
          relato,
          numeroSerie,
          acessorios,
          prazo,
          senha,
          testes: dados.testes[tipo] ?? {},
        });
        if (!aberta.ok) {
          setJaAberta(aberta.jaAberta ?? null);
          setAviso(aberta.aviso);
          return;
        }
        apagarRascunho(rascunho);
        esquecerLista();
        enviarFotos({ lojaId, osId: aberta.valor.id, numero: aberta.valor.numero }, fotos);
        router.replace(`/loja/${lojaId}/os/${aberta.valor.numero}?aberta=1`);
      } catch {
        setAviso("Sem resposta do servidor. Confira a internet e tente de novo: a OS não será duplicada.");
      }
    });
  }

  const quantasFaltam = Object.keys(erros).length;
  return (
    <form
      ref={formulario}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!salvando) salvar();
      }}
    >
      {recuperado && (
        <div role="status" className="recuperado">
          <span>Recuperamos o que você tinha digitado. Se havia fotos ou senha do aparelho, informe de novo.</span>
          <button type="button" className="botao pequeno" onClick={aoRecomecar}>Começar do zero</button>
          <button type="button" className="botao pequeno liso" onClick={() => { setRecuperado(false); }}>Continuar</button>
        </div>
      )}
      <div className="colunas em-blocos">
        <div className="metade pilha bloco">
          <EscolherCliente
            lojaId={lojaId}
            cliente={cliente}
            aoMudar={(novoCliente) => { mudar({ cliente: novoCliente }); }}
            erros={erros}
            focarAoAbrir={recomecou}
          />
          <div role="group" aria-label="Tipo de aparelho">
            <span className="rotulo">Tipo de aparelho</span>
            <div className="botoes">
              {(Object.keys(TIPOS) as TipoAparelho[]).map((t) => (
                <button key={t} type="button" className="botao" aria-pressed={t === tipo} onClick={() => { mudar({ tipo: t }); }}>
                  {TIPOS[t]}
                </button>
              ))}
            </div>
          </div>
          <Campo rotulo="Marca e modelo" erro={erros.modelo}>
            {(atributos) => (
              <input {...atributos} name="modelo" value={modelo} maxLength={120} autoComplete="off" onChange={(e) => { mudar({ modelo: e.target.value }); }} />
            )}
          </Campo>
          <Campo rotulo="IMEI ou número de série">
            {(atributos) => (
              <input {...atributos} name="numeroSerie" value={numeroSerie} maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => { mudar({ numeroSerie: e.target.value }); }} />
            )}
          </Campo>
          <Campo rotulo="O que o cliente relatou" erro={erros.relato}>
            {(atributos) => (
              <textarea {...atributos} name="relato" rows={3} value={relato} maxLength={2000} onChange={(e) => { mudar({ relato: e.target.value }); }} />
            )}
          </Campo>
          <Campo rotulo="Acessórios deixados">
            {(atributos) => (
              <input {...atributos} name="acessorios" value={acessorios} maxLength={500} autoComplete="off" placeholder="Carregador, capinha, chip" onChange={(e) => { mudar({ acessorios: e.target.value }); }} />
            )}
          </Campo>
          <Campo rotulo="Prazo combinado" erro={erros.prazo}>
            {(atributos) => (
              <input {...atributos} name="prazo" type="date" value={prazo} onChange={(e) => { mudar({ prazo: e.target.value }); }} />
            )}
          </Campo>
          <Campo rotulo="Senha do aparelho" dica={DICA_DA_SENHA}>
            {(atributos) => (
              <input {...atributos} name="senha" value={senha} maxLength={100} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => { setSenha(e.target.value); }} />
            )}
          </Campo>
          <div>
            <span className="rotulo">Fotos do aparelho</span>
            <EscolherFotos aoEscolher={(arquivos) => { iniciar(() => escolherFotos(arquivos)); }} />
            {fotos.length > 0 && (
              <ul className="fotos">
                {fotos.map((f, i) => (
                  <li key={f.previa}>
                    <Foto endereco={f.previa} numero={i + 1} />
                    <button
                      type="button"
                      className="botao"
                      aria-label={`Tirar a foto ${i + 1}`}
                      onClick={() => {
                        URL.revokeObjectURL(f.previa);
                        setFotos((atuais) => atuais.filter((a) => a !== f));
                      }}
                    >
                      <Icone nome="xis" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <a className="pular" href="#abrir-os">Pular o checklist</a>
        </div>
        <section className="metade">
          <div className="cabeca">
            <h2>Checklist de entrada</h2>
            <span className="nota">{testados(testes)}</span>
          </div>
          <p className="nota" style={{ margin: "8px 0" }}>
            Marque só o que testou com o cliente. O resto fica registrado como “não testado”.
          </p>
          <Checklist
            testes={testes}
            aoTestar={(item: string, resultado: ResultadoTeste) => {
              mudar({ testes: { ...dados.testes, [tipo]: { ...dados.testes[tipo], [item]: resultado } } });
            }}
          />
        </section>
      </div>
      <div className="barra">
        <button id="abrir-os" className="botao principal" disabled={salvando}>
          {salvando ? "Aguarde…" : "Abrir OS"}
        </button>
        <span role="alert" className="erro">
          {quantasFaltam > 0
            ? quantasFaltam === 1 ? "Falta conferir 1 campo." : `Falta conferir ${quantasFaltam} campos.`
            : aviso}
        </span>
        {jaAberta !== null && (
          <span className="botoes">
            <Link
              ref={verOs}
              className="botao pequeno"
              href={`/loja/${lojaId}/os/${jaAberta}`}
              onClick={() => {
                // As fotos só existem aqui; podem ser desta OS ou do próximo cliente.
                if (fotos.length > 0 && window.confirm(`Enviar as fotos escolhidas (${fotos.length}) para a OS ${jaAberta}?`)) {
                  enviarFotos({ lojaId, osId: dados.id, numero: jaAberta }, fotos);
                }
              }}
            >
              Ver OS {jaAberta}
            </Link>
            <button
              type="button"
              className="botao pequeno"
              onClick={() => {
                const id = crypto.randomUUID();
                mudar({ id });
                salvar(id);
              }}
            >
              Abrir outra com estes dados
            </button>
          </span>
        )}
      </div>
    </form>
  );
}
