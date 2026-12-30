import { expect, test } from "vitest";
import { RECUSAS_DA_SENHA } from "@/modules/acesso/recusas";
import { AVISOS } from "@/modules/avisos/textos";
import { RECUSAS } from "../../supabase/functions/acesso/atender.ts";
import { desfazendo } from "./ajuda";

test("toda recusa do banco e da função de acesso tem um aviso para o usuário", () =>
  desfazendo(async (banco) => {
    const { rows } = await banco.query<{ codigo: string }>(
      `select distinct (regexp_matches(prosrc, 'raise exception ''(\\w+)', 'g'))[1] as codigo
       from pg_proc where pronamespace in ('public'::regnamespace, 'privado'::regnamespace)`,
    );
    const codigos = [...rows.map((r) => r.codigo), ...RECUSAS, ...RECUSAS_DA_SENHA].sort();
    expect(codigos.length).toBeGreaterThan(10);
    expect(Object.keys(AVISOS).sort()).toEqual(codigos);
  }));
