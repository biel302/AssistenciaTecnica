import { expect, expectTypeOf, test } from "vitest";
import { type Centavos, centavos, escreverReais, lerReais } from "@/modules/dinheiro";

test.each([
  ["1.234,56", 123456],
  ["R$ 10", 1000],
  ["0,1", 10],
  ["1.234", 123400],
  ["19,99", 1999],
])("lê %s", (texto, esperado) => {
  expect(lerReais(texto)).toBe(esperado);
});

test.each(["", "abc", "-5", "10.50", "1,234", "1.23,00", "99999999999999999"])("recusa %j", (texto) => {
  expect(lerReais(texto)).toBeNull();
});

test("recusa fração de centavo", () => {
  expect(() => centavos(0.1 + 0.2)).toThrow(RangeError);
});

test("escreve em reais", () => {
  expect(escreverReais(centavos(-123456)).replace(/\s/g, " ")).toBe("-R$ 1.234,56");
});

test("número comum não serve como Centavos", () => {
  expectTypeOf<number>().not.toExtend<Centavos>();
});
