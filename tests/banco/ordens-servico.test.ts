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
    "select id from public.abrir_os($1, $2, 'Modelo', 'Não liga', p_cliente_nome => 'Cliente')",
    [lojaId, tipo],
  );
  return rows[0]?.id ?? "";
}

const comOs = (acao: (banco: Banco, lojaId: string, osId: string, usuarioId: string) => Promise<void>, tipo?: string) =>
  desfazendo(async (banco) => {
    const { lojaId, usuarioId } = await criarLoja(banco);
    await entrarComo(banco, usuarioId);
    await acao(banco, lojaId, await abrirOs(banco, lojaId, tipo), usuarioId);
  });

async function levarAte(banco: Banco, lojaId: string, osId: string, ...caminho: string[]) {
  for (const situacao of caminho) await banco.query(MUDAR, [lojaId, osId, situacao, "motivo"]);
}

async function comoIntruso(banco: Banco) {
  await virarAdministrador(banco);
  const intruso = await criarLoja(banco);
  await entrarComo(banco, intruso.usuarioId);
  return intruso;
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
    for (const tabela of ["os_lista", "os_contagem", "os_historico_lista", "clientes_lista", "clientes", "os_historico", "os_correcoes", "os_itens", "os_checklist"]) {
      expect((await banco.query(`select from public.${tabela}`)).rows).toHaveLength(0);
    }
    expect(await erroDe(banco, MUDAR, [lojaId, osId, "em_reparo", null])).toContain("sem_acesso_a_loja");
    expect(await erroDe(banco, MUDAR, [intruso.lojaId, osId, "em_reparo", null])).toContain("os_nao_encontrada");
    expect(
      await erroDe(banco, "select public.abrir_os($1, 'celular', 'M', 'R', p_cliente_id => $2)", [intruso.lojaId, cliente]),
    ).toContain("foreign key");
  }));

test("abrir OS grava cliente e checklist juntos, ou nada", () =>
  comOs(async (banco, lojaId) => {
    const abrir = `select numero from public.abrir_os($1, 'desktop', 'PC', 'Não liga', $2,
      p_cliente_nome => 'Cíntia', p_cliente_telefone => '81905550129')`;
    expect(await erroDe(banco, abrir, [lojaId, { "Face ID": "defeito" }])).toContain("item_fora_do_checklist");
    const cintia = "select from public.clientes_lista where busca like '%cintia 8190555%'";
    expect((await banco.query(cintia)).rows).toHaveLength(0);
    // O número da tentativa que falhou é reaproveitado.
    expect((await banco.query(abrir, [lojaId, { Liga: "defeito" }])).rows).toEqual([{ numero: 2 }]);
    expect((await banco.query(cintia)).rows).toHaveLength(1);
    const { rows } = await banco.query(
      `select momento, item, c.resultado from public.os_checklist c join public.ordens_servico o on o.id = c.os_id
       where o.numero = 2 and c.resultado <> 'nao_testado'`,
    );
    expect(rows).toEqual([{ momento: "entrada", item: "Liga", resultado: "defeito" }]);
  }));

test("peças e serviços somem da conta sem sumir do banco e travam na retirada", () =>
  comOs(async (banco, lojaId, osId, usuarioId) => {
    const adicionar = "select public.adicionar_item_os($1, $2, 'peca', 'Tela', $3) as id";
    const { rows } = await banco.query<{ id: string }>(adicionar, [lojaId, osId, 42000]);
    const remover = "select public.remover_item_os($1, $2)";
    expect(await erroDe(banco, adicionar, [lojaId, osId, -1])).toContain("valor_invalido");
    expect(await erroDe(banco, remover, [lojaId, rows[0]?.id])).toBeNull();
    expect(await erroDe(banco, remover, [lojaId, rows[0]?.id])).toContain("item_nao_encontrado");
    expect((await banco.query("select from public.os_itens where removido_por = auth.uid()")).rows).toHaveLength(1);
    const outro = await banco.query<{ id: string }>(adicionar, [lojaId, osId, 100]);
    const intruso = await comoIntruso(banco);
    expect(await erroDe(banco, remover, [intruso.lojaId, outro.rows[0]?.id])).toContain("item_nao_encontrado");
    await entrarComo(banco, usuarioId);
    await levarAte(banco, lojaId, osId, "em_reparo", "pronta", "entregue");
    expect(await erroDe(banco, adicionar, [lojaId, osId, 1])).toContain("aparelho_ja_retirado");
    expect(await erroDe(banco, remover, [lojaId, outro.rows[0]?.id])).toContain("aparelho_ja_retirado");
  }));

test("foto só entra e só aparece na OS da própria loja, até a retirada", () =>
  comOs(async (banco, lojaId, osId, usuarioId) => {
    const enviar = "insert into storage.objects (bucket_id, name) values ('fotos-os', $1)";
    const pasta = `${lojaId}/${osId}`;
    expect(await erroDe(banco, enviar, [`${pasta}/1.jpg`])).toBeNull();
    for (const errado of [`${lojaId}/outra/1.jpg`, `${pasta}/sub/1.jpg`, "1.jpg"]) {
      expect(await erroDe(banco, enviar, [errado])).toContain("row-level security");
    }
    // Nem quem enviou altera ou apaga: a foto é prova.
    expect((await banco.query("update storage.objects set name = name || 'x'")).rowCount).toBe(0);
    expect((await banco.query("delete from storage.objects")).rowCount).toBe(0);
    await comoIntruso(banco);
    expect(await erroDe(banco, enviar, [`${pasta}/2.jpg`])).toContain("row-level security");
    expect((await banco.query("select from storage.objects")).rows).toHaveLength(0);
    await entrarComo(banco, usuarioId);
    await levarAte(banco, lojaId, osId, "em_reparo", "pronta", "entregue");
    expect(await erroDe(banco, enviar, [`${pasta}/3.jpg`])).toContain("row-level security");
    await virarAdministrador(banco);
    expect((await banco.query("select public from storage.buckets where id = 'fotos-os'")).rows).toEqual([
      { public: false },
    ]);
  }));

test("corrigir a OS deixa rastro, não desfaz a correção de outra pessoa e trava na retirada", () =>
  comOs(async (banco, lojaId, osId, usuarioId) => {
    const corrigir = "select public.corrigir_os($1, $2, p_relato => $3)";
    const alvo = [lojaId, osId];
    expect(await erroDe(banco, "select public.corrigir_os($1, $2, p_modelo => 'Moto G84')", alvo)).toBeNull();
    expect(await erroDe(banco, corrigir, [...alvo, "Tela quebrada"])).toBeNull();
    expect(await erroDe(banco, corrigir, [...alvo, "Tela quebrada"])).toBeNull();
    expect(await erroDe(banco, corrigir, [...alvo, " "])).toContain("relato");
    const { rows } = await banco.query(
      "select campo, antes, depois, por_nome from public.os_historico_lista where campo is not null order by chave",
    );
    expect(rows).toEqual([
      { campo: "modelo", antes: "Modelo", depois: "Moto G84", por_nome: "Ana" },
      { campo: "relato", antes: "Não liga", depois: "Tela quebrada", por_nome: "Ana" },
    ]);
    expect(await erroDe(banco, "update public.clientes set nome = 'X'")).toContain("permission denied");
    await banco.query("select public.corrigir_os($1, $2, p_cliente_telefone => '81905550142')", alvo);
    await banco.query("select public.corrigir_os($1, $2, p_cliente_nome => 'Maria')", alvo);
    expect((await banco.query("select nome, telefone from public.clientes")).rows).toEqual([
      { nome: "Maria", telefone: "81905550142" },
    ]);
    await virarAdministrador(banco);
    for (const mexer of ["update public.os_correcoes set antes = 'X'", "delete from public.os_correcoes"]) {
      expect(await erroDe(banco, mexer)).toContain("registro_imutavel");
    }
    const intruso = await comoIntruso(banco);
    expect(await erroDe(banco, corrigir, [intruso.lojaId, osId, "X"])).toContain("os_nao_encontrada");
    expect(await erroDe(banco, corrigir, [...alvo, "X"])).toContain("sem_acesso_a_loja");
    await entrarComo(banco, usuarioId);
    await levarAte(banco, lojaId, osId, "em_reparo", "pronta", "entregue");
    expect(await erroDe(banco, corrigir, [...alvo, "X"])).toContain("aparelho_ja_retirado");
  }));

test("corrigir o cadastro deixa rastro em todas as OS do cliente na loja", () =>
  comOs(async (banco, lojaId, osId) => {
    await banco.query(
      `select public.abrir_os($1, 'celular', 'M', 'R', p_cliente_id =>
        (select cliente_id from public.ordens_servico where id = $2))`,
      [lojaId, osId],
    );
    await banco.query("select public.corrigir_os($1, $2, p_modelo => 'Só esta', p_cliente_nome => 'Novo')", [lojaId, osId]);
    const { rows } = await banco.query(
      `select o.numero, c.campo from public.os_correcoes c join public.ordens_servico o on o.id = c.os_id
        order by o.numero, c.campo`,
    );
    expect(rows).toEqual([
      { numero: 1, campo: "cliente_nome" },
      { numero: 1, campo: "modelo" },
      { numero: 2, campo: "cliente_nome" },
    ]);
  }));

test("corrigir o cadastro não troca o nome na OS já encerrada", () =>
  comOs(async (banco, lojaId, osId) => {
    await levarAte(banco, lojaId, osId, "em_reparo", "pronta", "entregue");
    const { rows } = await banco.query<{ id: string }>(
      `select id from public.abrir_os($1, 'celular', 'M', 'R', p_cliente_id =>
        (select cliente_id from public.ordens_servico where id = $2))`,
      [lojaId, osId],
    );
    await banco.query("select public.corrigir_os($1, $2, p_cliente_nome => 'Outro nome')", [lojaId, rows[0]?.id]);
    const nomes = await banco.query("select cliente_nome from public.os_lista order by numero");
    expect(nomes.rows).toEqual([{ cliente_nome: "Cliente" }, { cliente_nome: "Outro nome" }]);
    const rastro = await banco.query("select os_id, antes, depois from public.os_correcoes");
    expect(rastro.rows).toEqual([{ os_id: rows[0]?.id, antes: "Cliente", depois: "Outro nome" }]);
  }));

test("retirada sem conserto entra no histórico com autor", () =>
  comOs(async (banco, lojaId, osId) => {
    await banco.query("select public.mudar_situacao_os($1, $2, 'cancelada', 'Desistiu')", [lojaId, osId]);
    await banco.query("select public.registrar_retirada_os($1, $2)", [lojaId, osId]);
    const { rows } = await banco.query(
      "select situacao, retirada, por_nome from public.os_historico_lista order by chave desc limit 1",
    );
    expect(rows).toEqual([{ situacao: "cancelada", retirada: true, por_nome: "Ana" }]);
  }));

async function emDias(banco: Banco, dias: number) {
  const { rows } = await banco.query<{ dia: string }>(
    "select ((now() at time zone 'America/Recife')::date + $1::int)::text as dia",
    [dias],
  );
  return rows[0]?.dia ?? "";
}

test("a senha do aparelho some na retirada e nunca entra no histórico nem na busca", () =>
  comOs(async (banco, lojaId, osId) => {
    const trocar = (senha: string) =>
      banco.query("select public.corrigir_os($1, $2, p_senha => $3)", [lojaId, osId, senha]);
    const senhas = async () => (await banco.query<{ senha: string }>("select senha from public.os_senhas")).rows;
    await trocar(" segredo1 ");
    expect(await senhas()).toEqual([{ senha: "segredo1" }]);
    await trocar("segredo1");
    await trocar("segredo2");
    await banco.query("select public.corrigir_os($1, $2, p_modelo => 'Outro')", [lojaId, osId]);
    expect(await senhas()).toEqual([{ senha: "segredo2" }]);
    const rastro = await banco.query("select antes, depois from public.os_correcoes where campo = 'senha'");
    expect(rastro.rows).toEqual([{ antes: null, depois: null }, { antes: null, depois: null }]);
    const tudo = await banco.query(
      `select (select string_agg(l::text, '') from public.os_lista l) ||
        (select string_agg(h::text, '') from public.os_historico_lista h) as texto`,
    );
    expect(JSON.stringify(tudo.rows)).not.toContain("segredo");
    expect(await erroDe(banco, "delete from public.os_senhas")).toContain("permission denied");

    await trocar("");
    expect(await senhas()).toEqual([]);
    await trocar("segredo3");
    const usuario = await banco.query<{ sub: string }>("select auth.uid() as sub");
    await comoIntruso(banco);
    expect(await senhas()).toEqual([]);
    await virarAdministrador(banco);
    await entrarComo(banco, usuario.rows[0]?.sub ?? "");
    await levarAte(banco, lojaId, osId, "em_reparo", "pronta");
    expect(await senhas()).toEqual([{ senha: "segredo3" }]);
    await levarAte(banco, lojaId, osId, "entregue");
    await virarAdministrador(banco);
    expect(await senhas()).toEqual([]);
  }));

test("a senha some também na retirada sem conserto", () =>
  comOs(async (banco, lojaId, osId) => {
    await banco.query("select public.corrigir_os($1, $2, p_senha => 'x')", [lojaId, osId]);
    await levarAte(banco, lojaId, osId, "cancelada");
    await banco.query("select public.registrar_retirada_os($1, $2)", [lojaId, osId]);
    await virarAdministrador(banco);
    expect((await banco.query("select from public.os_senhas")).rowCount).toBe(0);
  }));

test("IMEI, acessórios e prazo: grava limpo, busca, corrige com rastro e recusa prazo impossível", () =>
  comOs(async (banco, lojaId, osId) => {
    const corrigir = (campo: string, valor: string) =>
      erroDe(banco, `select public.corrigir_os($1, $2, ${campo} => $3)`, [lojaId, osId, valor]);
    const amanha = await emDias(banco, 1);
    expect(await corrigir("p_numero_serie", " 35 209900 abc ")).toBeNull();
    expect(await corrigir("p_numero_serie", "35209900ABC")).toBeNull();
    expect(await corrigir("p_acessorios", "Carregador")).toBeNull();
    expect(await corrigir("p_prazo", amanha)).toBeNull();
    const { rows } = await banco.query(
      `select numero_serie, acessorios, prazo::text, prazo_dias_restantes from public.os_lista
        where busca like '%35209900abc%'`,
    );
    expect(rows).toEqual([
      { numero_serie: "35209900ABC", acessorios: "Carregador", prazo: amanha, prazo_dias_restantes: 1 },
    ]);
    expect(await corrigir("p_prazo", await emDias(banco, -1))).toContain("prazo_invalido");
    expect(await corrigir("p_prazo", await emDias(banco, 366))).toContain("prazo_invalido");
    for (const campo of ["p_numero_serie", "p_acessorios", "p_prazo"]) expect(await corrigir(campo, "")).toBeNull();
    const rastro = await banco.query("select campo, antes, depois from public.os_correcoes order by id");
    expect(rastro.rows).toEqual([
      { campo: "numero_serie", antes: null, depois: "35209900ABC" },
      { campo: "acessorios", antes: null, depois: "Carregador" },
      { campo: "prazo", antes: null, depois: amanha },
      { campo: "numero_serie", antes: "35209900ABC", depois: null },
      { campo: "acessorios", antes: "Carregador", depois: null },
      { campo: "prazo", antes: amanha, depois: null },
    ]);
  }));

test("repetir o pedido de abertura devolve a mesma OS, e só se for o mesmo pedido", () =>
  comOs(async (banco, lojaId) => {
    const abrir = `select numero from public.abrir_os($1, $7, $2, $3, $4, p_cliente_nome => $5,
      p_cliente_telefone => $6, p_id => '00000000-0000-4000-8000-0000000000aa',
      p_numero_serie => $8, p_acessorios => $9, p_prazo => $10, p_senha => $11)`;
    const pedido: unknown[] = [lojaId, "iPhone 12", "Sem som", { Liga: "funciona" }, "Maria", "81905550142", "celular", "35 1", "Capa", await emDias(banco, 3), "1-2-5"];
    expect((await banco.query(abrir, pedido)).rows).toEqual([{ numero: 2 }]);
    expect((await banco.query(abrir, pedido)).rows).toEqual([{ numero: 2 }]);
    for (const [i, outro] of [[1, "Dell"], [2, "Sem imagem"], [3, {}], [4, "José"], [5, "81905550199"], [6, "tablet"],
      [7, "352"], [8, ""], [9, await emDias(banco, 4)], [10, "1-2-3"]] as const) {
      expect(await erroDe(banco, abrir, pedido.with(i, outro))).toContain("os_ja_aberta");
    }
    const intruso = await comoIntruso(banco);
    expect(await erroDe(banco, abrir, pedido.with(0, intruso.lojaId))).toContain("duplicate key");
  }));
