import type { Metadata, Route } from "next";
import Form from "next/form";
import Link from "next/link";
import { Bloco, Selo } from "@/app/_ui/bloco";
import { Espera } from "@/app/_ui/espera";
import { Icone, type NomeDeIcone } from "@/app/_ui/icone";
import { posso } from "@/modules/acesso";
import { lerUltimoCaixa } from "@/modules/caixa";
import { lerLoja } from "@/modules/loja";
import { faltamNaLoja } from "@/modules/loja/regras";
import { contarOs } from "@/modules/ordem-servico";
import { listarPendencias } from "./pendencias";

export const metadata: Metadata = { title: "Início" };

export default async function Inicio({ params }: PageProps<"/loja/[lojaId]">) {
  const { lojaId } = await params;
  const [{ contagem, aReceber }, caixa, loja, dono, gerencia, atende] = await Promise.all([
    contarOs(lojaId), lerUltimoCaixa(lojaId), lerLoja(lojaId), posso(lojaId, "loja"), posso(lojaId, "equipe"), posso(lojaId, "atender"),
  ]);
  const faltam = dono ? faltamNaLoja(loja) : [];
  const comecando = dono && (contagem.todas === 0 || caixa === null);
  const pendencias = listarPendencias({ contagem, aReceber, caixa, faltamNaLoja: faltam, comecando, soConserto: !atende });
  const base = `/loja/${lojaId}` as const;
  return (
    <>
      <div className="cabeca">
        <h1>Início</h1>
        {atende && <Link className="botao principal" href={`${base}/os/nova`}><Icone nome="mais" />Nova OS<Espera /></Link>}
      </div>
      <Form action={`${base}/os`} role="search" className="busca com-botao">
        <input type="search" name="busca" maxLength={100} autoComplete="off" aria-label="Procurar uma OS" placeholder="Número, cliente ou aparelho" />
        <button className="botao">Procurar</button>
      </Form>
      <div className="em-blocos secoes">
        {comecando && (
          <Bloco titulo="Primeiros passos" icone="certo" nota="Este quadro some depois da primeira OS e do primeiro caixa.">
            <ol className="passos">
              <Passo feito={faltam.length === 0} href={`${base}/ajustes`} nome="Completar os dados da loja" nota="CNPJ, telefone e endereço saem nos papéis entregues ao cliente." />
              <Passo feito={caixa !== null} href={`${base}/caixa`} nome="Abrir o caixa" nota="Conte o troco da gaveta. Só com ele aberto dá para receber." />
              <Passo feito={contagem.todas > 0} href={`${base}/os/nova`} nome="Abrir a primeira OS" nota="Leva menos de um minuto. O cliente é cadastrado junto." />
            </ol>
          </Bloco>
        )}
        {(pendencias.length > 0 || !comecando) && (
          <Bloco titulo="Precisa de atenção" icone="relogio" nota="O mais urgente vem primeiro. Toque em um item para resolver.">
            {pendencias.length === 0 ? (
              <p className="tudo-certo"><Selo icone="certo" tom="bom" />Nada pendente agora. Bom trabalho!</p>
            ) : (
              <ul className="linhas">
                {pendencias.map((p) => (
                  <li key={p.titulo}>
                    <Link href={`${base}${p.destino}` as Route}>
                      <Selo icone={p.icone} tom={p.tom} />
                      <span><strong>{p.titulo}</strong><span className="nota">{p.oQueFazer}</span></span>
                      <Espera />
                      <Icone nome="seguir" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Bloco>
        )}
        <Bloco titulo="O que você pode fazer" icone="dica">
          <ul className="linhas em-duas">
            <Atalho href={`${base}/os`} icone="os" nome={atende ? "Acompanhar os consertos" : "Trabalhar nos consertos"} nota={atende ? "Situação, dias na loja, prazo e garantia de cada aparelho." : "Atualize a situação, o checklist, as fotos e as peças de cada aparelho."} />
            {!atende && (
              <Atalho href={`${base}/os?filtro=aguardando-aprovacao` as Route} icone="relogio" nome="Ver o que espera aprovação" nota="Para saber o que ainda não pode ser consertado." />
            )}
            {atende && (
              <>
                <Atalho href={`${base}/caixa`} icone="caixa" nome="Cuidar do dinheiro" nota="Lançar entradas e saídas e conferir no fim do dia." />
                <Atalho href={`${base}/clientes`} icone="clientes" nome="Achar alguém" nota="Telefone, cadastro e tudo o que a pessoa já consertou." />
              </>
            )}
            {gerencia
              ? <Atalho href={`${base}/ajustes`} icone="equipe" nome="Chamar a equipe" nota="Convide atendentes e técnicos por link." />
              : <Atalho href={`${base}/ajustes`} icone="cadeado" nome="Trocar a sua senha" nota="E ver o que o seu papel pode fazer." />}
          </ul>
        </Bloco>
      </div>
    </>
  );
}

function Atalho<R extends string>({ href, icone, nome, nota }: { href: Route<R>; icone: NomeDeIcone; nome: string; nota: string }) {
  return (
    <li>
      <Link href={href}>
        <Selo icone={icone} tom="info" />
        <span><strong>{nome}</strong><span className="nota">{nota}</span></span>
        <Espera />
      </Link>
    </li>
  );
}

function Passo<R extends string>({ feito, href, nome, nota }: { feito: boolean; href: Route<R>; nome: string; nota: string }) {
  return (
    <li className={feito ? "feito" : undefined}>
      <span className="marca">{feito && <Icone nome="certo" />}</span>
      <div><strong>{nome}</strong>{feito && <span className="so-leitor"> (feito)</span>}<div className="nota">{nota}</div></div>
      {!feito && <Link className="botao pequeno" href={href}>Fazer<span className="so-leitor">: {nome}</span></Link>}
    </li>
  );
}
