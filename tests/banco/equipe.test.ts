import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { type Banco, criarLoja, desfazendo, emDuasConexoes, entrarComo, erroDe, identificar, virarAdministrador } from "./ajuda";

async function comoAdministradorDoBanco<T>(banco: Banco, acao: () => Promise<T>): Promise<T> {
  await virarAdministrador(banco);
  return acao();
}

async function criarUsuario(banco: Banco): Promise<string> {
  const id = randomUUID();
  await comoAdministradorDoBanco(banco, () => banco.query("insert into auth.users (id) values ($1)", [id]));
  return id;
}

async function pedir(banco: Banco, sql: string, valores: unknown[] = []): Promise<string> {
  const { rows } = await banco.query<{ v: string }>(sql, valores);
  return rows[0]?.v ?? "";
}

const convidar = (banco: Banco, lojaId: string) => pedir(banco, "select public.criar_convite($1) as v", [lojaId]);
const ACEITAR = "select public.aceitar_convite($1, $2)";
const MUDAR_PAPEL = "select public.mudar_papel($1, $2, $3)";
const REMOVER = "select public.remover_membro($1, $2)";
const LINK_DE_SENHA = "select public.gerar_link_de_senha($1, $2) as v";

/** Chama como a função "acesso", que usa a chave de serviço. */
async function comoServico(banco: Banco, sql: string, valores: unknown[]) {
  await virarAdministrador(banco);
  await banco.query("set local role service_role");
  return erroDe(banco, sql, valores);
}
const consumir = (banco: Banco, token: string) => comoServico(banco, "select public.consumir_link_de_senha($1)", [token]);

/** A loja de Ana (dona) com Beto (funcionário), que entrou por convite. */
const comEquipe = (acao: (banco: Banco, ids: { lojaId: string; dono: string; funcionario: string }) => Promise<void>) =>
  desfazendo(async (banco) => {
    const { lojaId, usuarioId: dono } = await criarLoja(banco);
    const funcionario = await criarUsuario(banco);
    await entrarComo(banco, dono);
    const convite = await convidar(banco, lojaId);
    await entrarComo(banco, funcionario);
    await banco.query(ACEITAR, [convite, " Beto "]);
    await acao(banco, { lojaId, dono, funcionario });
  });

async function tornarAdministrador(banco: Banco, usuarioId: string) {
  await comoAdministradorDoBanco(banco, () =>
    banco.query("insert into privado.administradores values ($1)", [usuarioId]));
}

test("o convite coloca a pessoa como funcionário, e funcionário não faz o que é do dono", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    const { rows } = await banco.query("select nome, papel from public.membros where usuario_id = $1", [funcionario]);
    expect(rows).toEqual([{ nome: "Beto", papel: "funcionario" }]);
    for (const [sql, valores] of [
      ["select public.criar_convite($1)", [lojaId]],
      ["select public.links_da_equipe($1)", [lojaId]],
      [MUDAR_PAPEL, [lojaId, funcionario, "dono"]],
      [REMOVER, [lojaId, dono]],
      [LINK_DE_SENHA, [lojaId, dono]],
      ["select public.estornar_lancamento($1, gen_random_uuid(), 'x')", [lojaId]],
      ["select public.baixar_saldo_os($1, gen_random_uuid(), 'x')", [lojaId]],
    ] as const) {
      expect(await erroDe(banco, sql, [...valores])).toContain("so_o_dono");
    }
    expect((await banco.query("update public.lojas set nome = 'Minha'")).rowCount).toBe(0);
    // O dia a dia continua com ele.
    expect(await erroDe(banco, "select public.abrir_caixa($1, 0)", [lojaId])).toBeNull();
  }));

test("um convite vale para uma pessoa, uma vez", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    await entrarComo(banco, dono);
    const convite = await convidar(banco, lojaId);
    // O dono abre o próprio link: não vira funcionário nem gasta o convite.
    expect(await erroDe(banco, ACEITAR, [convite, "Ana"])).toContain("ja_participa");
    const caio = await criarUsuario(banco);
    await entrarComo(banco, caio);
    expect(await erroDe(banco, ACEITAR, [convite, "Caio"])).toBeNull();
    // A resposta se perdeu e ele repete.
    expect(await erroDe(banco, ACEITAR, [convite, "Caio"])).toBeNull();
    expect((await banco.query("select from public.membros")).rows).toHaveLength(3);
    const outro = await criarUsuario(banco);
    await entrarComo(banco, outro);
    expect(await erroDe(banco, ACEITAR, [convite, "Outro"])).toContain("link_ja_usado");
    expect(await erroDe(banco, ACEITAR, ["inventado", "Outro"])).toContain("link_invalido");
    // Repetir depois de removido não recoloca ninguém na loja.
    await entrarComo(banco, dono);
    await banco.query(REMOVER, [lojaId, caio]);
    await entrarComo(banco, caio);
    expect(await erroDe(banco, ACEITAR, [convite, "Caio"])).toContain("sem_acesso_a_loja");
    expect(funcionario).not.toBe(caio);
  }));

test("convite vencido, cancelado ou de quem deixou de ser dono não entra", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    await entrarComo(banco, dono);
    const vencido = await convidar(banco, lojaId);
    await virarAdministrador(banco);
    await banco.query("update privado.links set expira_em = now() - interval '1 second' where hash = privado.hash_do_token($1)", [vencido]);
    await entrarComo(banco, dono);
    const cancelado = await convidar(banco, lojaId);
    const { rows } = await banco.query<{ id: string }>("select id from public.links_da_equipe($1)", [lojaId]);
    expect(rows).toHaveLength(1);
    await banco.query("select public.cancelar_link($1)", [rows[0]?.id]);
    // Beto vira dono e tira Ana, que tinha guardado um convite para voltar.
    const guardado = await convidar(banco, lojaId);
    await banco.query(MUDAR_PAPEL, [lojaId, funcionario, "dono"]);
    await entrarComo(banco, funcionario);
    await banco.query(REMOVER, [lojaId, dono]);
    await entrarComo(banco, dono);
    for (const token of [vencido, cancelado, guardado]) {
      expect(await erroDe(banco, ACEITAR, [token, "Ana"])).toContain("link_vencido");
    }
    await entrarComo(banco, funcionario);
    expect((await banco.query("select id from public.links_da_equipe($1)", [lojaId])).rows).toEqual([]);
  }));

test("quem sai perde o acesso na hora, continua no histórico e pode voltar", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    await banco.query("select public.abrir_caixa($1, 0)", [lojaId]);
    await entrarComo(banco, dono);
    await banco.query(REMOVER, [lojaId, funcionario]);
    expect((await banco.query("select aberto_por_nome from public.caixas_lista")).rows).toEqual([{ aberto_por_nome: "Beto" }]);
    expect(await erroDe(banco, REMOVER, [lojaId, funcionario])).toContain("membro_nao_encontrado");
    const volta = await convidar(banco, lojaId);
    await entrarComo(banco, funcionario);
    expect((await banco.query("select from public.lojas")).rows).toHaveLength(0);
    expect(await erroDe(banco, "select public.fechar_caixa($1, '{}')", [lojaId])).toContain("sem_acesso_a_loja");
    await banco.query(ACEITAR, [volta, "Beto"]);
    expect((await banco.query("select from public.lojas")).rows).toHaveLength(1);
    await virarAdministrador(banco);
    expect(await erroDe(banco, "delete from public.membros")).toContain("registro_imutavel");
  }));

test("a loja nunca fica sem dono", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    await entrarComo(banco, dono);
    expect(await erroDe(banco, REMOVER, [lojaId, dono])).toContain("loja_sem_dono");
    expect(await erroDe(banco, MUDAR_PAPEL, [lojaId, dono, "funcionario"])).toContain("loja_sem_dono");
    await banco.query(MUDAR_PAPEL, [lojaId, funcionario, "dono"]);
    expect(await erroDe(banco, REMOVER, [lojaId, dono])).toBeNull();
  }));

test("dois donos tirando um ao outro ao mesmo tempo: sobra um", async () => {
  await emDuasConexoes(async ([a, b], esperar) => {
    const { lojaId, usuarioId: ana } = await criarLoja(a);
    const bia = randomUUID();
    await a.query("insert into auth.users (id) values ($1)", [bia]);
    await a.query("insert into public.membros (loja_id, usuario_id, nome, papel) values ($1, $2, 'Bia', 'dono')", [lojaId, bia]);
    await identificar(a, ana);
    await identificar(b, bia);
    await a.query("begin");
    await a.query(REMOVER, [lojaId, bia]);
    expect(await esperar(REMOVER, [lojaId, ana])).toContain("sem_acesso_a_loja");
  });
});

test("rebaixar outro dono não abre caminho para a senha dele", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    await entrarComo(banco, dono);
    await banco.query(MUDAR_PAPEL, [lojaId, funcionario, "dono"]);
    await banco.query(MUDAR_PAPEL, [lojaId, funcionario, "funcionario"]);
    expect(await erroDe(banco, LINK_DE_SENHA, [lojaId, funcionario])).toContain("senha_fora_do_alcance");
    // Nem removendo e convidando de volta. O nome continua o de antes.
    await banco.query(MUDAR_PAPEL, [lojaId, funcionario, "dono"]);
    await banco.query(REMOVER, [lojaId, funcionario]);
    const convite = await convidar(banco, lojaId);
    await entrarComo(banco, funcionario);
    await banco.query(ACEITAR, [convite, "Outro nome"]);
    await entrarComo(banco, dono);
    expect(await erroDe(banco, LINK_DE_SENHA, [lojaId, funcionario])).toContain("senha_fora_do_alcance");
    expect(await pedir(banco, "select nome as v from public.membros where usuario_id = $1", [funcionario])).toBe("Beto");
  }));

test("ao mesmo tempo: um convite serve a uma pessoa, e só um link de senha vale", async () => {
  await emDuasConexoes(async ([a, b], esperar) => {
    const { lojaId, usuarioId: ana } = await criarLoja(a);
    const [bia, caio] = [randomUUID(), randomUUID()];
    await a.query("insert into auth.users (id) values ($1), ($2)", [bia, caio]);
    await identificar(a, ana);
    const convite = await convidar(a, lojaId);
    await identificar(a, bia);
    await identificar(b, caio);
    await a.query("begin");
    await a.query(ACEITAR, [convite, "Bia"]);
    expect(await esperar(ACEITAR, [convite, "Caio"])).toContain("link_ja_usado");

    await identificar(a, ana);
    await identificar(b, ana);
    await a.query("begin");
    const primeiro = await pedir(a, LINK_DE_SENHA, [lojaId, bia]);
    expect(await esperar(LINK_DE_SENHA, [lojaId, bia])).toBe("passou");
    await expect(a.query("select public.consumir_link_de_senha($1)", [primeiro])).rejects.toThrow("link_vencido");
  });
});

test("ao mesmo tempo: o convite de quem está saindo da equipe não passa", async () => {
  await emDuasConexoes(async ([a, b], esperar) => {
    const { lojaId, usuarioId: ana } = await criarLoja(a);
    const [bia, caio] = [randomUUID(), randomUUID()];
    await a.query("insert into auth.users (id) values ($1), ($2)", [bia, caio]);
    await a.query("insert into public.membros (loja_id, usuario_id, nome, papel) values ($1, $2, 'Bia', 'dono')", [lojaId, bia]);
    await identificar(a, ana);
    const convite = await convidar(a, lojaId);
    await identificar(a, bia);
    await identificar(b, caio);
    await a.query("begin");
    await a.query(REMOVER, [lojaId, ana]);
    expect(await esperar(ACEITAR, [convite, "Caio"])).toContain("link_vencido");
  });
});

test("loja nova só com convite da administração, e uma loja por convite", () =>
  comEquipe(async (banco, { lojaId, dono }) => {
    const criar = "select public.criar_loja('Loja Nova', 'Davi', $1) as v";
    await entrarComo(banco, dono);
    for (const sql of ["select public.criar_convite_de_loja()", "select public.convites_de_loja()", "select public.lojas_da_plataforma()"]) {
      expect(await erroDe(banco, sql)).toContain("so_o_administrador");
    }
    const deEquipe = await convidar(banco, lojaId);
    const operador = await criarUsuario(banco);
    await tornarAdministrador(banco, operador);
    await entrarComo(banco, operador);
    const convite = await pedir(banco, "select public.criar_convite_de_loja() as v");
    expect((await banco.query("select from public.convites_de_loja()")).rows).toHaveLength(1);
    const davi = await criarUsuario(banco);
    await entrarComo(banco, davi);
    // Convite de equipe não cria loja; convite de loja não entra em equipe.
    expect(await erroDe(banco, criar, [deEquipe])).toContain("link_invalido");
    expect(await erroDe(banco, ACEITAR, [convite, "Davi"])).toContain("link_invalido");
    const nova = await pedir(banco, criar, [convite]);
    expect(await pedir(banco, criar, [convite])).toBe(nova);
    expect((await banco.query("select nome, papel from public.membros")).rows).toEqual([{ nome: "Davi", papel: "dono" }]);
    // O administrador vê nomes de lojas e donos, e nada do que há dentro delas.
    await entrarComo(banco, operador);
    const { rows } = await banco.query("select loja_nome, dono_nome from public.lojas_da_plataforma() where loja_id = $1", [nova]);
    expect(rows).toEqual([{ loja_nome: "Loja Nova", dono_nome: "Davi" }]);
    expect((await banco.query("select from public.lojas")).rows).toHaveLength(0);
  }));

test("o convite tem teto de contas, e as funções do servidor não atendem usuário", () =>
  comEquipe(async (banco, { lojaId, dono }) => {
    await entrarComo(banco, dono);
    const convite = await convidar(banco, lojaId);
    const reservar = "select public.reservar_conta($1)";
    for (const sql of [reservar, "select public.conferir_link($1)", "select public.consumir_link_de_senha($1)"]) {
      expect(await erroDe(banco, sql, [convite])).toContain("permission denied");
    }
    for (let vez = 0; vez < 10; vez++) expect(await comoServico(banco, reservar, [convite])).toBeNull();
    expect(await comoServico(banco, reservar, [convite])).toContain("link_vencido");
    const { rows } = await banco.query("select * from public.conferir_link($1)", [convite]);
    expect(rows).toEqual([{ finalidade: "equipe", loja_nome: "Loja", pessoa_nome: null }]);
  }));

test("o dono troca a senha de quem é só funcionário dele", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    await entrarComo(banco, dono);
    const antigo = await pedir(banco, LINK_DE_SENHA, [lojaId, funcionario]);
    const novo = await pedir(banco, LINK_DE_SENHA, [lojaId, funcionario]);
    expect(await consumir(banco, antigo)).toContain("link_vencido");
    expect(await consumir(banco, novo)).toBeNull();
    expect(await consumir(banco, novo)).toContain("link_ja_usado");
    // Fica à vista quem gerou.
    await entrarComo(banco, dono);
    const { rows } = await banco.query("select para_nome, por_nome from public.links_da_equipe($1) where usado_em is not null", [lojaId]);
    expect(rows).toEqual([{ para_nome: "Beto", por_nome: "Ana" }]);
  }));

test("o link de senha não alcança outro dono, quem tem outra loja nem a administração", () =>
  comEquipe(async (banco, { lojaId, dono, funcionario }) => {
    const pedirSenha = async () => {
      await entrarComo(banco, dono);
      return erroDe(banco, LINK_DE_SENHA, [lojaId, funcionario]);
    };
    await entrarComo(banco, dono);
    const guardado = await pedir(banco, LINK_DE_SENHA, [lojaId, funcionario]);
    await tornarAdministrador(banco, funcionario);
    expect(await pedirSenha()).toContain("senha_fora_do_alcance");
    // O link já estava na mão do dono quando a pessoa ganhou mais acesso.
    expect(await consumir(banco, guardado)).toContain("link_vencido");
    await virarAdministrador(banco);
    await banco.query("delete from privado.administradores");
    const outra = await criarLoja(banco);
    await banco.query("insert into public.membros (loja_id, usuario_id, nome, papel) values ($1, $2, 'Beto', 'funcionario')", [outra.lojaId, funcionario]);
    expect(await pedirSenha()).toContain("senha_fora_do_alcance");
    expect(await consumir(banco, guardado)).toContain("link_vencido");
    // Quem não é da equipe nem se procura.
    await entrarComo(banco, dono);
    expect(await erroDe(banco, LINK_DE_SENHA, [lojaId, outra.usuarioId])).toContain("membro_nao_encontrado");
    // A administração troca a do dono.
    const operador = await criarUsuario(banco);
    await tornarAdministrador(banco, operador);
    await entrarComo(banco, operador);
    expect(await consumir(banco, await pedir(banco, LINK_DE_SENHA, [lojaId, dono]))).toBeNull();
  }));
