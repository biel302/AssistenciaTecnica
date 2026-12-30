/** "2027-03-29" vira "29/03/2027", sem passar por fuso horário. */
export function escreverDia(data: string): string {
  return data.split("-").reverse().join("/");
}

const dia = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Recife" });

/** O dia de hoje na loja, como "2027-03-29". */
export function hoje(): string {
  return dia.format(new Date());
}

/** O dia, na loja, em que algo aconteceu. */
export function diaDoMomento(instante: string): string {
  return dia.format(new Date(instante));
}

const momento = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Recife",
});
export function escreverMomento(instante: string): string {
  return momento.format(new Date(instante));
}

const curto = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Recife",
});
export function escreverMomentoCurto(instante: string): string {
  return curto.format(new Date(instante));
}
