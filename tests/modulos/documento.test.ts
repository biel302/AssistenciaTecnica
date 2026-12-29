import { expect, test } from "vitest";
import { escreverDocumento, lerDocumento } from "@/modules/documento";

test.each([
  ["11.222.333/0001-81", "11222333000181"],
  // Exemplo publicado pela Receita Federal para o CNPJ com letras.
  ["12.abc.345/01de-35", "12ABC34501DE35"],
  ["529.982.247-25", "52998224725"],
  ["11.222.333/0001-82", null],
  ["12.ABC.345/01DE-36", null],
  ["529.982.247-52", null],
  ["111.111.111-11", null],
  ["00.000.000/0000-00", null],
  ["1122233300018", null],
  ["", null],
])("documento %j", (texto, esperado) => {
  expect(lerDocumento(texto)).toBe(esperado);
});

test("documento escrito com pontuação", () => {
  expect(escreverDocumento("11222333000181")).toBe("CNPJ 11.222.333/0001-81");
  expect(escreverDocumento("52998224725")).toBe("CPF 529.982.247-25");
});
