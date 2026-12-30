import { expect, test } from "vitest";
import { type Banco, criarLoja, desfazendo, emDuasConexoes, entrarComo, erroDe, identificar, virarAdministrador } from "./ajuda";

const CORRIGIR = "select public.corrigir_cliente($1, $2, $3, $4, $5, $6)";

/** Duas OS do mesmo cliente, com um item de R$ 100,00 em cada, e o caixa aberto. */
const comCliente = (acao: (banco: Banco, ids: { lojaId: string; clienteId: string; os: [string, string] }) => Promise<void>) =>
  desfazendo(async (banco) => {
    const { lojaId, usuarioId } = await criarLoja(banco);
    await entrarComo(banco, usuarioId);
    await banco.query("select public.abrir_caixa($1, 0)", [lojaId]);
    const { rows } = await banco.query<{ id: string }>(
      "insert into public.clientes (loja_id, nome, telefone) values ($1, 'Cíntia', '81905550129') returning id",
      [lojaId],
    );
    const clienteId = rows[0]?.id ?? "";
    const os: string[] = [];
    for (let vez = 0; vez < 2; vez++) {
      const aberta = await banco.query<{ id: string }>(
        "select id from public.abrir_os($1, 'celular', 'Moto', 'Não liga', p_cliente_id => $2)",
        [lojaId, clienteId],
      );
      os.push(aberta.rows[0]?.id ?? "");
      await banco.query("select public.adicionar_item_os($1, $2, 'servico', 'Reparo', 10000)", [lojaId, os[vez]]);
    }
    await acao(banco, { lojaId, clienteId, os: [os[0] ?? "", os[1] ?? ""] });
  });

async function ler(banco: Banco, sql: string): Promise<unknown[]> {
  const { rows } = await banco.query<Record<string, unknown>>(sql);
  return rows;
}

async function entregar(banco: Banco, lojaId: string, osId: string) {
  for (const para of ["em_reparo", "pronta", "entregue"]) {
    await banco.query("select public.mudar_situacao_os($1, $2, $3)", [lojaId, osId, para]);
  }
}

test("corrigir o cadastro deixa rastro só nas OS que ainda estão na loja", () =>
  comCliente(async (banco, { lojaId, clienteId, os }) => {
    await entregar(banco, lojaId, os[0]);
    await banco.query(CORRIGIR, [lojaId, clienteId, "Cíntia Rocha", null, "cintia@exemplo.test", "52998224725"]);
    const rastro = await banco.query("select os_id, campo, antes, depois from public.os_correcoes order by id");
    expect(rastro.rows).toEqual([
      { os_id: os[1], campo: "cliente_nome", antes: "Cíntia", depois: "Cíntia Rocha" },
      { os_id: os[1], campo: "cliente_email", antes: null, depois: "cintia@exemplo.test" },
      { os_id: os[1], campo: "cliente_cpf_cnpj", antes: null, depois: "52998224725" },
    ]);
    // Nulo não mexe; vazio apaga.
    await banco.query(CORRIGIR, [lojaId, clienteId, null, "", null, null]);
    const { rows } = await banco.query("select nome, telefone, email, cpf_cnpj from public.clientes");
    expect(rows).toEqual([{ nome: "Cíntia Rocha", telefone: null, email: "cintia@exemplo.test", cpf_cnpj: "52998224725" }]);
    // A OS entregue continua com o nome da época.
    const entregue = await banco.query("select cliente_nome from public.os_lista where id = $1", [os[0]]);
    expect(entregue.rows).toEqual([{ cliente_nome: "Cíntia" }]);
  }));

test("o cadastro só muda pela correção, e não aceita dado inválido", () =>
  comCliente(async (banco, { lojaId, clienteId }) => {
    expect(await erroDe(banco, "update public.clientes set email = 'a@b.co'")).toContain("permission denied");
    await banco.query("insert into public.clientes (loja_id, nome, cpf_cnpj) values ($1, 'Outro', '52998224725')", [lojaId]);
    const corrigir = (nome: string | null, telefone: string | null, email: string | null, documento: string | null) =>
      erroDe(banco, CORRIGIR, [lojaId, clienteId, nome, telefone, email, documento]);
    expect(await corrigir(null, null, null, "52998224725")).toContain("documento_de_outro_cliente");
    expect(await corrigir(" ", null, null, null)).toContain("violates check");
    expect(await corrigir(null, "123", null, null)).toContain("violates check");
    expect(await corrigir(null, null, "sem-arroba", null)).toContain("violates check");
    expect(await erroDe(banco, CORRIGIR, [lojaId, lojaId, "X", null, null, null])).toContain("cliente_nao_encontrado");
  }));

test("a receber: só as entregues que ainda devem", () =>
  comCliente(async (banco, { lojaId, clienteId, os }) => {
    const aReceber = () => ler(banco, "select id, cliente_id, falta_centavos from public.os_a_receber");
    expect(await aReceber()).toEqual([]);
    await banco.query("select public.receber_os($1, $2, 'pix', 4000)", [lojaId, os[0]]);
    await entregar(banco, lojaId, os[0]);
    expect(await aReceber()).toEqual([{ id: os[0], cliente_id: clienteId, falta_centavos: 6000 }]);
    const { rows } = await banco.query<{ id: string }>("select public.receber_os($1, $2, 'pix', 6000) as id", [lojaId, os[0]]);
    expect(await aReceber()).toEqual([]);
    // Estornar o recebimento faz a dívida voltar.
    await banco.query("select public.estornar_lancamento($1, $2, 'Pix devolvido')", [lojaId, rows[0]?.id]);
    expect(await aReceber()).toHaveLength(1);
  }));

test("orçamento recusado não é dívida", () =>
  comCliente(async (banco, { lojaId, os }) => {
    await banco.query("select public.mudar_situacao_os($1, $2, 'cancelada', 'Desistiu')", [lojaId, os[0]]);
    await banco.query("select public.registrar_retirada_os($1, $2)", [lojaId, os[0]]);
    expect((await banco.query("select from public.os_a_receber")).rows).toHaveLength(0);
  }));

test("a baixa encerra a dívida, com motivo, e só depois da entrega", () =>
  comCliente(async (banco, { lojaId, os }) => {
    const baixar = (motivo: string) => erroDe(banco, "select public.baixar_saldo_os($1, $2, $3)", [lojaId, os[0], motivo]);
    expect(await baixar("Desconto")).toContain("baixa_antes_da_entrega");
    await banco.query("select public.receber_os($1, $2, 'pix', 4000)", [lojaId, os[0]]);
    await entregar(banco, lojaId, os[0]);
    expect(await baixar(" ")).toContain("violates check");
    expect(await baixar("Desconto")).toBeNull();
    expect((await banco.query("select valor_centavos from public.os_baixas")).rows).toEqual([{ valor_centavos: 6000 }]);
    expect((await banco.query("select from public.os_a_receber")).rows).toHaveLength(0);
    expect(await baixar("De novo")).toContain("nada_a_receber");
    expect(await erroDe(banco, "select public.receber_os($1, $2, 'pix', 1)", [lojaId, os[0]])).toContain("recebimento_maior_que_a_divida");
  }));

test("quem só tem OS encerradas guarda o rastro na última", () =>
  comCliente(async (banco, { lojaId, clienteId, os }) => {
    await entregar(banco, lojaId, os[0]);
    await entregar(banco, lojaId, os[1]);
    await banco.query(CORRIGIR, [lojaId, clienteId, "Cíntia Rocha", null, null, null]);
    expect((await banco.query("select os_id, campo from public.os_correcoes")).rows).toEqual([{ os_id: os[1], campo: "cliente_nome" }]);
  }));

test("a nota se registra depois da entrega, não se repete e a removida não some do banco", () =>
  comCliente(async (banco, { lojaId, os }) => {
    await entregar(banco, lojaId, os[0]);
    const registrar = "select public.registrar_nota_os($1, $2, $3, $4, $5) as id";
    const { rows } = await banco.query<{ id: string }>(registrar, [lojaId, os[0], "servico", " 123 ", "https://nota.exemplo.test/123"]);
    expect(await erroDe(banco, registrar, [lojaId, os[0], "servico", "123", ""])).toContain("nota_ja_registrada");
    expect(await erroDe(banco, registrar, [lojaId, lojaId, "servico", "123", ""])).toContain("os_nao_encontrada");
    for (const link of ["javascript:alert(1)", "http://sem.seguranca", "https://com espaço"]) {
      expect(await erroDe(banco, registrar, [lojaId, os[0], "produto", "9", link])).toContain("violates check");
    }
    const remover = "select public.remover_nota_os($1, $2)";
    expect(await erroDe(banco, remover, [lojaId, rows[0]?.id])).toBeNull();
    expect(await erroDe(banco, remover, [lojaId, rows[0]?.id])).toContain("nota_nao_encontrada");
    expect(await erroDe(banco, registrar, [lojaId, os[0], "servico", "123", ""])).toBeNull();
    expect((await banco.query("select from public.os_notas")).rows).toHaveLength(2);
    await virarAdministrador(banco);
    expect(await erroDe(banco, "delete from public.os_notas")).toContain("registro_imutavel");
  }));

test("outra loja não vê nem corrige clientes, notas e dívidas", () =>
  comCliente(async (banco, { lojaId, clienteId, os }) => {
    await entregar(banco, lojaId, os[0]);
    const { rows } = await banco.query<{ id: string }>("select public.registrar_nota_os($1, $2, 'servico', '1') as id", [lojaId, os[0]]);
    await virarAdministrador(banco);
    const intruso = await criarLoja(banco);
    await entrarComo(banco, intruso.usuarioId);
    for (const tabela of ["clientes_lista", "os_a_receber", "os_notas", "os_baixas"]) {
      expect((await banco.query(`select from public.${tabela}`)).rows).toHaveLength(0);
    }
    expect(await erroDe(banco, CORRIGIR, [lojaId, clienteId, "X", null, null, null])).toContain("sem_acesso_a_loja");
    expect(await erroDe(banco, CORRIGIR, [intruso.lojaId, clienteId, "X", null, null, null])).toContain("cliente_nao_encontrado");
    expect(await erroDe(banco, "select public.registrar_nota_os($1, $2, 'servico', '2')", [intruso.lojaId, os[0]])).toContain("os_nao_encontrada");
    expect(await erroDe(banco, "select public.remover_nota_os($1, $2)", [intruso.lojaId, rows[0]?.id])).toContain("nota_nao_encontrada");
  }));

test("receber e dar baixa ao mesmo tempo: a baixa leva só o que sobrou", async () => {
  await emDuasConexoes(async ([a, b], esperar) => {
    const { lojaId, usuarioId } = await criarLoja(a);
    await identificar(a, usuarioId);
    await identificar(b, usuarioId);
    await a.query("select public.abrir_caixa($1, 0)", [lojaId]);
    const { rows } = await a.query<{ id: string }>(
      "select id from public.abrir_os($1, 'celular', 'Moto', 'Não liga', p_cliente_nome => 'Cíntia')", [lojaId]);
    const osId = rows[0]?.id ?? "";
    await a.query("select public.adicionar_item_os($1, $2, 'servico', 'Reparo', 10000)", [lojaId, osId]);
    await entregar(a, lojaId, osId);
    await a.query("begin");
    await a.query("select public.receber_os($1, $2, 'pix', 7000)", [lojaId, osId]);
    expect(await esperar("select public.baixar_saldo_os($1, $2, 'Desconto')", [lojaId, osId])).toBe("passou");
    const saldo = await a.query("select recebido_centavos, baixado_centavos, falta_centavos from public.os_saldos where os_id = $1", [osId]);
    expect(saldo.rows).toEqual([{ recebido_centavos: 7000, baixado_centavos: 3000, falta_centavos: 0 }]);
  });
});

test("a receber responde rápido em loja nova, que a estatística do banco ainda não conhece", () =>
  desfazendo(async (banco) => {
    const encher = async (quantas: number) => {
      const { lojaId, usuarioId } = await criarLoja(banco);
      await banco.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: usuarioId })]);
      await banco.query(
        `with c as (insert into public.clientes (loja_id, nome) values ($1, 'Cíntia') returning id),
           o as (insert into public.ordens_servico (loja_id, numero, cliente_id, tipo_aparelho, modelo, relato)
             select $1, n, c.id, 'celular', 'Moto', 'Não liga' from c, generate_series(1, $2::int) n returning id)
         insert into public.os_itens (loja_id, os_id, tipo, descricao, valor_centavos) select $1, id, 'servico', 'Reparo', 100 from o`,
        [lojaId, quantas]);
      await banco.query("update public.ordens_servico set situacao = 'entregue', retirado_em = now() where loja_id = $1", [lojaId]);
      // Metade foi paga em parte.
      await banco.query(
        `with cx as (insert into public.caixas (loja_id) values ($1) returning id)
         insert into public.lancamentos (loja_id, caixa_id, tipo, forma, valor_centavos, motivo, os_id)
           select $1, cx.id, 'entrada', 'pix', 40, 'Recebimento', o.id from cx, public.ordens_servico o where o.loja_id = $1 and o.numero % 2 = 0`,
        [lojaId]);
      return { lojaId, usuarioId };
    };
    await banco.query("set local session_replication_role = replica");
    for (let i = 0; i < 200; i++) await encher(2);
    await banco.query("analyze");
    const { lojaId, usuarioId } = await encher(3000);
    await entrarComo(banco, usuarioId);
    await banco.query("set local statement_timeout = '1500ms'");
    const { rows } = await banco.query("select quantas, falta_centavos from public.os_a_receber_total where loja_id = $1", [lojaId]);
    expect(rows).toEqual([{ quantas: 3000, falta_centavos: 240000 }]);
  }));
