import { expect, test } from "vitest";
import { padroesDeBusca } from "@/modules/busca";
import { escreverTelefone, lerTelefone } from "@/modules/telefone";

test.each([
  ["Cíntia Rocha", ["%cintia%", "%rocha%"]],
  ["(81) 90555-0142", ["%81905550142%"]],
  ["+55 81 90555-0142", ["%81905550142%"]],
  ["081 90555-0142", ["%81905550142%"]],
  ["11151", ["%11151%"]],
  ["OS 11151", ["%11151%"]],
  ["#11151", ["%11151%"]],
  ["50%_a", ["%50\\%\\_a%"]],
  ["529.982.247-25", ["%52998224725%"]],
  ["11.222.333/0001-81", ["%11222333000181%"]],
  ["12.ABC.345/01DE-35", ["%12abc34501de35%"]],
  ["  ", []],
  ["()", []],
])("busca %j", (texto, esperado) => {
  expect(padroesDeBusca(texto)).toEqual(esperado);
});

test.each([
  ["+55 (81) 90555-0142", "81905550142"],
  ["081 90555-0142", "81905550142"],
  ["(81) 3555-0142", "8135550142"],
  ["(55) 99555-0142", "55995550142"],
  ["(81) 990555-01422", null],
  ["(81) 0555-0142", null],
])("telefone %j", (texto, esperado) => {
  expect(lerTelefone(texto)).toBe(esperado);
});

test("telefone vai e volta", () => {
  expect(lerTelefone("(81) 90555-0142")).toBe("81905550142");
  expect(escreverTelefone("81905550142")).toBe("(81) 90555-0142");
  expect(lerTelefone("5550142")).toBeNull();
});
