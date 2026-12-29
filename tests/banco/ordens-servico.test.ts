import { expect, test } from "vitest";
import { type Banco, criarLoja, desfazendo, entrarComo, erroDe, virarAdministrador } from "./ajuda";

const MUDAR = "select public.mudar_situacao_os($1, $2, $3, $4)";

async function criarCliente(banco: Banco, lojaId: string) {
  const { rows } = await banco.query<{ id: string }>(
    "insert into public.clientes (loja_id, nome) values ($1, 'Cliente') returning id",
    [lojaId],
  );
  return rows[0]?.id;
}

async function abrirOs(banco: Banco, lojaId: string, tipo = "celular") {
  const { rows } = await banco.query<{ id: string }>(
    "select public.abrir_os($1, $2, $3, 'Modelo', 'Não liga') as id",
    [lojaId, await criarCliente(banco, lojaId), tipo],
  );
  return rows[0]?.id ?? "";
}

const comOs = (acao: (banco: Banco, lojaId: string, osId: string) => Promise<void>, tipo?: string) =>
  desfazendo(async (banco) => {
    const { lojaId, usuarioId } = await criarLoja(banco);
    await entrarComo(banco, usuarioId);
    await acao(banco, lojaId, await abrirOs(banco, lojaId, tipo));
  });

async function levarAte(banco: Banco, lojaId: string, osId: string, ...caminho: string[]) {
  for (const situacao of caminho) await banco.query(MUDAR, [lojaId, osId, situacao, "motivo"]);
}

test("a garantia conta da entrega, não da abertura", () =>
  comOs(async (banco, lojaId, osId) => {
    // Recua a abertura sem passar pelas regras, só para simular 40 dias na bancada.
    await virarAdministrador(banco);
    await banco.query("set local session_replication_role = replica");
    await banco.query("update public.ordens_servico set aberta_em = now() - interval '40 days' where id = $1", [osId]);
    await banco.query("set local session_replication_role = origin");
    await banco.query("set local role authenticated");
    await levarAte(banco, lojaId, osId, "em_reparo", "pronta");
    const antes = await banco.query("select garantia_ate from public.os_lista where id = $1", [osId]);
    expect(antes.rows).toEqual([{ garantia_ate: null }]);
    await levarAte(banco, lojaId, osId, "entregue");
    const { rows } = await banco.query(
      `select dias_na_loja, garantia_ate - (now() at time zone 'America/Recife')::date as garantia
       from public.os_lista where id = $1`,
      [osId],
    );
    expect(rows).toEqual([{ dias_na_loja: 40, garantia: 90 }]);
  }));

test("a situação só muda pelos caminhos permitidos", () =>
  comOs(async (banco, lojaId, osId) => {
    expect(await erroDe(banco, MUDAR, [lojaId, osId, "entregue", null])).toContain("transicao_invalida");
    expect(await erroDe(banco, MUDAR, [lojaId, osId, "aberta", null])).toContain("transicao_invalida");
    await virarAdministrador(banco);
    expect(
      await erroDe(banco, "update public.ordens_servico set situacao = 'pronta' where id = $1", [osId]),
    ).toContain("transicao_invalida");
  }));

test("cancelar exige motivo e OS nunca é apagada", () =>
  comOs(async (banco, lojaId, osId) => {
    expect(await erroDe(banco, MUDAR, [lojaId, osId, "cancelada", " "])).toContain("motivo_obrigatorio");
    expect(await erroDe(banco, MUDAR, [lojaId, osId, "cancelada", "Desistiu"])).toBeNull();
    await virarAdministrador(banco);
    expect(await erroDe(banco, "delete from public.ordens_servico where id = $1", [osId])).toContain(
      "registro_imutavel",
    );
  }));

test("todo caminho fica no histórico, com motivo", () =>
  comOs(async (banco, lojaId, osId) => {
    await levarAte(banco, lojaId, osId, "aguardando_aprovacao", "nao_aprovada");
    const { rows } = await banco.query(
      "select situacao, motivo from public.os_historico where os_id = $1 order by id",
      [osId],
    );
    expect(rows).toEqual([
      { situacao: "aberta", motivo: null },
      { situacao: "aguardando_aprovacao", motivo: "motivo" },
      { situacao: "nao_aprovada", motivo: "motivo" },
    ]);
  }));

test("aparelho devolvido sem conserto sai da loja sem garantia e a OS encerra", () =>
  comOs(async (banco, lojaId, osId) => {
    const retirar = "select public.registrar_retirada_os($1, $2)";
    expect(await erroDe(banco, retirar, [lojaId, osId])).toContain("retirada_invalida");
    await levarAte(banco, lojaId, osId, "sem_solucao");
    await banco.query(retirar, [lojaId, osId]);
    const { rows } = await banco.query(
      "select garantia_ate, retirado_em is not null as saiu from public.os_lista where id = $1",
      [osId],
    );
    expect(rows).toEqual([{ garantia_ate: null, saiu: true }]);
    expect(await erroDe(banco, MUDAR, [lojaId, osId, "em_reparo", "x"])).toContain("aparelho_ja_retirado");
  }));

test("garantia menor que 90 dias é recusada", () =>
  comOs(async (banco, _lojaId, osId) => {
    await virarAdministrador(banco);
    expect(
      await erroDe(banco, "update public.ordens_servico set garantia_dias = 30 where id = $1", [osId]),
    ).toContain("garantia_minima_legal");
  }));

test("checklist nasce não testado e só com itens do tipo de aparelho", () =>
  comOs(async (banco, lojaId, osId) => {
    const { rows } = await banco.query<{ item: string; resultado: string }>(
      "select item, resultado from public.os_checklist where os_id = $1 and momento = 'entrada'",
      [osId],
    );
    expect(rows.map((r) => r.item)).toContain("Coolers");
    expect(rows.map((r) => r.item)).not.toContain("Face ID");
    expect(new Set(rows.map((r) => r.resultado))).toEqual(new Set(["nao_testado"]));
    const testar = "select public.registrar_teste_os($1, $2, 'entrada', $3, 'defeito')";
    expect(await erroDe(banco, testar, [lojaId, osId, "Face ID"])).toContain("item_fora_do_checklist");
    expect(await erroDe(banco, testar, [lojaId, osId, "Liga"])).toBeNull();
    await virarAdministrador(banco);
    expect(
      await erroDe(
        banco,
        "insert into public.os_checklist (loja_id, os_id, tipo_aparelho, momento, item) values ($1, $2, 'celular', 'entrada', 'Face ID')",
        [lojaId, osId],
      ),
    ).toContain("foreign key");
  }, "desktop"));

test("checklist de entrada não muda depois que o serviço começa", () =>
  comOs(async (banco, lojaId, osId) => {
    await levarAte(banco, lojaId, osId, "em_reparo");
    const testar = "select public.registrar_teste_os($1, $2, $3, 'Liga', 'funciona')";
    expect(await erroDe(banco, testar, [lojaId, osId, "entrada"])).toContain("checklist_de_entrada_encerrado");
    expect(await erroDe(banco, testar, [lojaId, osId, "saida"])).toBeNull();
  }));

test("todo tipo de aparelho tem checklist", () =>
  desfazendo(async (banco) => {
    const { rows } = await banco.query(
      `select t from unnest(enum_range(null::public.tipo_aparelho)) as t
       where not exists (select from public.checklist_itens where tipo_aparelho = t)`,
    );
    expect(rows).toEqual([]);
  }));

test("a numeração é seguida e própria de cada loja", () =>
  desfazendo(async (banco) => {
    const primeira = await criarLoja(banco);
    const segunda = await criarLoja(banco);
    for (const { lojaId, usuarioId } of [primeira, segunda]) {
      await entrarComo(banco, usuarioId);
      await abrirOs(banco, lojaId);
      await abrirOs(banco, lojaId);
      const { rows } = await banco.query("select numero from public.os_lista order by numero");
      expect(rows).toEqual([{ numero: 1 }, { numero: 2 }]);
      await virarAdministrador(banco);
    }
  }));

test("outra loja não vê a OS, não mexe nela e não usa o cliente dela", () =>
  comOs(async (banco, lojaId, osId) => {
    const cliente = await criarCliente(banco, lojaId);
    await virarAdministrador(banco);
    const intruso = await criarLoja(banco);
    await entrarComo(banco, intruso.usuarioId);
    for (const tabela of ["os_lista", "clientes", "os_historico", "os_checklist"]) {
      expect((await banco.query(`select from public.${tabela}`)).rows).toHaveLength(0);
    }
    expect(await erroDe(banco, MUDAR, [lojaId, osId, "em_reparo", null])).toContain("sem_acesso_a_loja");
    expect(await erroDe(banco, MUDAR, [intruso.lojaId, osId, "em_reparo", null])).toContain("os_nao_encontrada");
    expect(
      await erroDe(banco, "select public.abrir_os($1, $2, 'celular', 'M', 'R')", [intruso.lojaId, cliente]),
    ).toContain("foreign key");
  }));
