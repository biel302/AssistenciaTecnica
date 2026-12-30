import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { cuidaDe, PAPEIS, type Papel, papelPode, type Permissao } from "@/modules/acesso/papeis";
import { type Banco, criarLoja, desfazendo, emDuasConexoes, entrarComo, erroDe, identificar, virarAdministrador } from "./ajuda";

const DE_PAPEL = /so_o_dono|so_a_gerencia|so_o_atendimento/;
const OUTRO = "gen_random_uuid()";

/** Cada pedido que depende do papel, pela permissão que a tela consulta. */
const PEDIDOS: Record<Permissao, string[]> = {
  atender: [
    "select public.abrir_os($1, 'outro', 'X', 'Y', p_cliente_nome => 'Z')",
    `select public.corrigir_cliente($1, ${OUTRO}, 'X')`,
    `select public.corrigir_os($1, ${OUTRO}, p_cliente_nome => 'X')`,
    `select public.corrigir_os($1, ${OUTRO}, p_cliente_telefone => '')`,
    `select public.mudar_situacao_os($1, ${OUTRO}, 'entregue')`,
    `select public.registrar_retirada_os($1, ${OUTRO})`,
    `select public.registrar_nota_os($1, ${OUTRO}, 'servico', '1')`,
    `select public.remover_nota_os($1, ${OUTRO})`,
  ],
  caixa: [
    "select public.abrir_caixa($1, 0)",
    "select public.lancar_no_caixa($1, 'saida', 'pix', 1, 'x')",
    "select public.fechar_caixa($1, '{}')",
    `select public.receber_os($1, ${OUTRO}, 'pix', 1)`,
  ],
  estornar: [`select public.estornar_lancamento($1, ${OUTRO}, 'x')`, `select public.baixar_saldo_os($1, ${OUTRO}, 'x')`],
  equipe: [
    "select public.criar_convite($1, 'atendente')",
    "select public.criar_convite($1, 'tecnico')",
    "select public.links_da_equipe($1)",
    `select public.remover_membro($1, ${OUTRO})`,
  ],
  loja: [
    "select public.criar_convite($1, 'gerente')",
    `select public.mudar_papel($1, ${OUTRO}, 'tecnico')`,
    `select public.gerar_link_de_senha($1, ${OUTRO})`,
  ],
};

/** Uma loja com uma pessoa de cada papel, uma OS entregue com dívida e outra em aberto. */
const comHierarquia = (acao: (banco: Banco, lojaId: string, quem: Record<Papel, string>, os: { entregue: string; aberta: string }) => Promise<void>) =>
  desfazendo(async (banco) => {
    const { lojaId, usuarioId: dono } = await criarLoja(banco);
    const quem = { dono, gerente: randomUUID(), atendente: randomUUID(), tecnico: randomUUID() };
    for (const papel of ["gerente", "atendente", "tecnico"] as const) await incluir(banco, lojaId, quem[papel], papel);
    await entrarComo(banco, dono);
    const abrir = async () => (await banco.query<{ id: string }>("select id from public.abrir_os($1, 'outro', 'X', 'Y', p_cliente_nome => 'Zé', p_cliente_telefone => '81999990000')", [lojaId])).rows[0]?.id ?? "";
    const os = { entregue: await abrir(), aberta: await abrir() };
    await banco.query("select public.adicionar_item_os($1, $2, 'servico', 'Conserto', 1000)", [lojaId, os.entregue]);
    await banco.query("select public.abrir_caixa($1, 500)", [lojaId]);
    await banco.query("select public.receber_os($1, $2, 'pix', 400)", [lojaId, os.entregue]);
    await banco.query("select public.registrar_nota_os($1, $2, 'servico', '1')", [lojaId, os.entregue]);
    for (const passo of ["em_reparo", "pronta", "entregue"]) await banco.query("select public.mudar_situacao_os($1, $2, $3)", [lojaId, os.entregue, passo]);
    await acao(banco, lojaId, quem, os);
  });

async function incluir(banco: Banco, lojaId: string, id: string, papel: Papel) {
  await banco.query("insert into auth.users (id) values ($1)", [id]);
  await banco.query("insert into public.membros (loja_id, usuario_id, nome, papel) values ($1, $2, $3, $3::text::public.papel)", [lojaId, id, papel]);
}

test.each([...PAPEIS])("%s: o banco recusa exatamente o que a tela esconde", (papel) =>
  comHierarquia(async (banco, lojaId, quem) => {
    await entrarComo(banco, quem[papel]);
    for (const [permissao, pedidos] of Object.entries(PEDIDOS) as [Permissao, string[]][]) {
      for (const sql of pedidos) {
        const recusou = DE_PAPEL.test((await erroDe(banco, sql, [lojaId])) ?? "");
        expect({ sql, recusou }).toEqual({ sql, recusou: !papelPode(papel, permissao) });
      }
    }
    expect((await banco.query("update public.lojas set nome = 'Nova'")).rowCount).toBe(papelPode(papel, "loja") ? 1 : 0);
    const cadastrou = (await erroDe(banco, "insert into public.clientes (loja_id, nome) values ($1, 'X')", [lojaId])) === null;
    expect(cadastrou).toBe(papelPode(papel, "atender"));
    // A tela de dinheiro vem vazia, e não com números errados.
    for (const tabela of ["caixas", "lancamentos_lista", "os_saldos", "os_a_receber", "os_a_receber_total", "os_notas", "clientes", "clientes_lista"]) {
      const { rows } = await banco.query(`select from public.${tabela}`);
      expect({ tabela, ve: rows.length > 0 }).toEqual({ tabela, ve: papelPode(papel, "caixa") });
    }
  }));

test("o técnico conserta: situação, checklist, peças, dados do aparelho e senha", () =>
  comHierarquia(async (banco, lojaId, { tecnico }, { aberta }) => {
    await entrarComo(banco, tecnico);
    for (const sql of [
      "select public.registrar_teste_os($1, $2, 'entrada', (select item from public.os_checklist where os_id = $2 and momento = 'entrada' limit 1), 'defeito')",
      "select public.corrigir_os($1, $2, p_numero_serie => '123', p_senha => '1234')",
      "select public.adicionar_item_os($1, $2, 'peca', 'Tela', 5000)",
      "select public.mudar_situacao_os($1, $2, 'em_reparo')",
      "select public.mudar_situacao_os($1, $2, 'pronta')",
    ]) {
      expect({ sql, erro: await erroDe(banco, sql, [lojaId, aberta]) }).toEqual({ sql, erro: null });
    }
    expect((await banco.query("select senha from public.os_senhas")).rows).toEqual([{ senha: "1234" }]);
    expect(await erroDe(banco, "select public.mudar_situacao_os($1, $2, 'entregue')", [lojaId, aberta])).toContain("so_o_atendimento");
  }));

test("do cliente, o técnico vê nome e telefone na OS, e nunca o CPF ou o e-mail", () =>
  comHierarquia(async (banco, lojaId, { atendente, tecnico }, { aberta }) => {
    await entrarComo(banco, atendente);
    await banco.query("select public.corrigir_cliente($1, (select cliente_id from public.os_lista where id = $2), p_nome => 'Zeca', p_email => 'ze@exemplo.test', p_cpf_cnpj => '52998224725')", [lojaId, aberta]);
    const campos = async () => (await banco.query<{ campo: string }>("select campo from public.os_historico_lista where campo is not null order by campo")).rows.map((l) => l.campo);
    expect(await campos()).toEqual(["cliente_cpf_cnpj", "cliente_email", "cliente_nome"]);
    await entrarComo(banco, tecnico);
    expect(await campos()).toEqual(["cliente_nome"]);
    expect((await banco.query("select cliente_nome, cliente_telefone from public.os_lista where id = $1", [aberta])).rows)
      .toEqual([{ cliente_nome: "Zeca", cliente_telefone: "81999990000" }]);
  }));

test("quem perde o papel no meio de um recebimento não recebe acima da dívida", () =>
  emDuasConexoes(async ([a, b], esperar) => {
    const { lojaId, usuarioId: dono } = await criarLoja(a);
    const atendente = randomUUID();
    await incluir(a, lojaId, atendente, "atendente");
    await identificar(a, dono);
    await identificar(b, atendente);
    await a.query("select public.abrir_caixa($1, 0)", [lojaId]);
    const { rows: [os] } = await a.query<{ id: string }>("select id from public.abrir_os($1, 'outro', 'X', 'Y', p_cliente_nome => 'Zé')", [lojaId]);
    await a.query("select public.adicionar_item_os($1, $2, 'servico', 'Conserto', 1000)", [lojaId, os?.id]);
    await a.query("begin");
    await a.query("select from public.ordens_servico where id = $1 for update", [os?.id]);
    await a.query("select public.mudar_papel($1, $2, 'tecnico')", [lojaId, atendente]);
    expect(await esperar("select public.receber_os($1, $2, 'pix', 999999)", [lojaId, os?.id])).toContain("recebimento_maior_que_a_divida");
  }));

test("cada um convida e remove só de quem cuida, e a pessoa entra com o papel do convite", async () => {
  for (const eu of PAPEIS) {
    for (const papel of PAPEIS) {
      await comHierarquia(async (banco, lojaId, quem) => {
        const pode = cuidaDe(eu, papel);
        await entrarComo(banco, quem[eu]);
        const convidar = "select public.criar_convite($1, $2) as token";
        // Dono não nasce de convite nem quando outro dono convida.
        const convida = pode && papel !== "dono";
        expect({ eu, papel, convida: (await erroDe(banco, convidar, [lojaId, papel])) === null }).toEqual({ eu, papel, convida });
        if (convida) {
          const { rows: [convite] } = await banco.query<{ token: string }>(convidar, [lojaId, papel]);
          const nova = randomUUID();
          await virarAdministrador(banco);
          await banco.query("insert into auth.users (id) values ($1)", [nova]);
          await entrarComo(banco, nova);
          await banco.query("select public.aceitar_convite($1, 'Nova')", [convite?.token]);
          expect((await banco.query("select papel from public.membros where usuario_id = $1", [nova])).rows).toEqual([{ papel }]);
        }
        // Outra pessoa do mesmo papel: tirar a si mesmo é outro caso.
        const alvo = randomUUID();
        await virarAdministrador(banco);
        await incluir(banco, lojaId, alvo, papel);
        await entrarComo(banco, quem[eu]);
        expect({ eu, papel, remove: (await erroDe(banco, "select public.remover_membro($1, $2)", [lojaId, alvo])) === null }).toEqual({ eu, papel, remove: pode });
      });
    }
  }
});

test("o gerente só vê e cancela os convites de quem ele cuida; rebaixado, os dele deixam de valer", () =>
  comHierarquia(async (banco, lojaId, { dono, gerente }) => {
    const links = async () => (await banco.query<{ id: string; papel: string | null }>("select id, papel from public.links_da_equipe($1) order by papel", [lojaId])).rows;
    await entrarComo(banco, dono);
    await banco.query("select public.criar_convite($1, 'gerente'), public.gerar_link_de_senha($1, $2)", [lojaId, gerente]);
    const doDono = await links();
    expect(doDono.map((l) => l.papel)).toEqual(["gerente", null]);
    await entrarComo(banco, gerente);
    const { rows: [convite] } = await banco.query<{ token: string }>("select public.criar_convite($1, 'tecnico') as token", [lojaId]);
    expect((await links()).map((l) => l.papel)).toEqual(["tecnico"]);
    for (const { id } of doDono) expect(await erroDe(banco, "select public.cancelar_link($1)", [id])).toContain("so_o_dono");
    await entrarComo(banco, dono);
    await banco.query("select public.mudar_papel($1, $2, 'atendente')", [lojaId, gerente]);
    const nova = randomUUID();
    await virarAdministrador(banco);
    await banco.query("insert into auth.users (id) values ($1)", [nova]);
    await entrarComo(banco, nova);
    expect(await erroDe(banco, "select public.aceitar_convite($1, 'Nova')", [convite?.token])).toContain("link_vencido");
  }));

test("o gerente que tenta tirar alguém promovido no mesmo instante não consegue", () =>
  emDuasConexoes(async ([a, b], esperar) => {
    const { lojaId, usuarioId: dono } = await criarLoja(a);
    const [gerente, tecnico] = [randomUUID(), randomUUID()];
    await incluir(a, lojaId, gerente, "gerente");
    await incluir(a, lojaId, tecnico, "tecnico");
    await identificar(a, dono);
    await identificar(b, gerente);
    await a.query("begin");
    await a.query("select public.mudar_papel($1, $2, 'dono')", [lojaId, tecnico]);
    expect(await esperar("select public.remover_membro($1, $2)", [lojaId, tecnico])).toContain("so_o_dono");
  }));
