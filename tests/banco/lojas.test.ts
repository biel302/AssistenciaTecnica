import { expect, test } from "vitest";
import { criarLoja, desfazendo, entrarComo, erroDe } from "./ajuda";

test("cada usuário vê só a própria loja e a própria equipe", () =>
  desfazendo(async (banco) => {
    const minha = await criarLoja(banco);
    await criarLoja(banco);
    await entrarComo(banco, minha.usuarioId);
    const lojas = await banco.query("select id from public.lojas");
    const membros = await banco.query("select loja_id, usuario_id from public.membros");
    expect(lojas.rows).toEqual([{ id: minha.lojaId }]);
    expect(membros.rows).toEqual([{ loja_id: minha.lojaId, usuario_id: minha.usuarioId }]);
  }));

test("usuário não entra sozinho em outra loja", () =>
  desfazendo(async (banco) => {
    const minha = await criarLoja(banco);
    const outra = await criarLoja(banco);
    await entrarComo(banco, minha.usuarioId);
    expect(
      await erroDe(banco, "insert into public.membros values ($1, $2, 'Eu')", [outra.lojaId, minha.usuarioId]),
    ).toContain("permission denied");
  }));

test("sem login não se lê nada", () =>
  desfazendo(async (banco) => {
    await criarLoja(banco);
    await banco.query("set local role anon");
    expect(await erroDe(banco, "select * from public.lojas")).toContain("permission denied");
  }));

test("quem cadastra a primeira loja vira membro dela, uma vez só", () =>
  desfazendo(async (banco) => {
    const usuarioId = "00000000-0000-4000-8000-00000000abcd";
    await banco.query("insert into auth.users (id) values ($1)", [usuarioId]);
    await entrarComo(banco, usuarioId);
    const criar = "select public.criar_loja('Loja Nova', 'Bia')";
    expect(await erroDe(banco, criar)).toBeNull();
    expect((await banco.query("select nome from public.membros")).rows).toEqual([{ nome: "Bia" }]);
    expect(await erroDe(banco, criar)).toContain("ja_tem_loja");
  }));

test("a equipe muda os dados da própria loja, e só eles", () =>
  desfazendo(async (banco) => {
    const minha = await criarLoja(banco);
    const outra = await criarLoja(banco);
    await entrarComo(banco, minha.usuarioId);
    const mudar = "update public.lojas set nome = 'Nova', cpf_cnpj = '11222333000181', telefone = '8135550142', endereco = 'Rua A' where id = $1";
    expect((await banco.query(mudar, [minha.lojaId])).rowCount).toBe(1);
    expect((await banco.query(mudar, [outra.lojaId])).rowCount).toBe(0);
    expect(await erroDe(banco, "update public.lojas set ultimo_numero_os = 0")).toContain("permission denied");
    expect(await erroDe(banco, "update public.lojas set cpf_cnpj = '123'")).toContain("violates check");
  }));
