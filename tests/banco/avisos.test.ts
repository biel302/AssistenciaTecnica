import { expect, test } from "vitest";
import { AVISOS } from "@/modules/avisos/textos";
import { desfazendo } from "./ajuda";

test("toda recusa do banco tem um aviso para o usuário", () =>
  desfazendo(async (banco) => {
    const { rows } = await banco.query<{ codigo: string }>(
      `select distinct (regexp_matches(prosrc, 'raise exception ''(\\w+)', 'g'))[1] as codigo
       from pg_proc where pronamespace in ('public'::regnamespace, 'privado'::regnamespace)`,
    );
    const codigos = rows.map((r) => r.codigo).sort();
    expect(codigos.length).toBeGreaterThan(10);
    expect(Object.keys(AVISOS).sort()).toEqual(codigos);
  }));
