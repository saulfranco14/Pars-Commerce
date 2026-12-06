import { MAX_GRAMS, MAX_NOTE, MIN_GRAMS, gramsForMoney, gramsLabel, priceForGrams, specsProblem } from "@/features/domicilio/helpers/productSale";
import { formatPesos } from "@/features/qr/helpers/format";

import type { SaleSettings } from "@/features/domicilio/interfaces/business";
import type { ListLineInput, PricedLine } from "@/features/domicilio/interfaces/list";

export const MAX_MONEY = 5000;
export const MAX_PIECES = 99;

type Priced = { ok: true; line: PricedLine } | { ok: false; message: string };

/** Turns what the neighbor picked into a line with its price, refusing anything the business does not offer. */
export function priceListLine(sale: SaleSettings, price: number, input: Pick<ListLineInput, "grams" | "money" | "specs" | "note">): Priced {
  const specs = (input.specs ?? []).map((item) => ({ label: item.label, choice: item.choice }));
  const problem = specsProblem(sale.specs, specs);
  if (problem) return { ok: false, message: problem };
  // The business's own order, so one pick is stored once however it was tapped.
  const rank = (item: { label: string; choice: string }) => {
    const group = sale.specs.findIndex((candidate) => candidate.label === item.label);
    return group * 100 + sale.specs[group].choices.indexOf(item.choice);
  };
  specs.sort((left, right) => rank(left) - rank(right));
  const note = sale.allow_note ? input.note?.trim().slice(0, MAX_NOTE) || null : null;

  if (sale.sold_by !== "kilo") {
    if (input.grams || input.money) return { ok: false, message: "Este producto se pide por pieza." };
    return { ok: true, line: { grams: null, money: null, unitPrice: price, specs, note } };
  }
  if (input.money) {
    if (!sale.by_money) return { ok: false, message: "Este producto no se vende por dinero." };
    if (!Number.isFinite(input.money) || input.money < 1 || input.money > MAX_MONEY) return { ok: false, message: "Escribe cuánto quieres gastar." };
    const money = Math.round(input.money * 100) / 100;
    const grams = gramsForMoney(price, money);
    if (grams < MIN_GRAMS || grams > MAX_GRAMS) return { ok: false, message: "Con esa cantidad no alcanza o es demasiado." };
    return { ok: true, line: { grams, money, unitPrice: money, specs, note } };
  }
  const grams = input.grams ?? null;
  if (grams === null || !Number.isInteger(grams) || grams < MIN_GRAMS || grams > MAX_GRAMS) return { ok: false, message: "Elige cuánto quieres." };
  return { ok: true, line: { grams, money: null, unitPrice: priceForGrams(price, grams), specs, note } };
}

/** Two picks are the same line when product, amount, choices and note match: then only the quantity grows. */
export function sameLine(left: Pick<PricedLine, "grams" | "money" | "specs" | "note">, right: Pick<PricedLine, "grams" | "money" | "specs" | "note">): boolean {
  const key = (line: typeof left) => JSON.stringify([line.grams ?? null, line.money === null || line.money === undefined ? null : Number(line.money), [...line.specs].map((item) => `${item.label}:${item.choice}`).sort(), line.note ?? null]);
  return key(left) === key(right);
}

/** «¾ kg · aplanada · sin piel», «$20 · unos 835 g · recién salida». */
export function lineDetail(line: Pick<PricedLine, "grams" | "money" | "specs">): string {
  const amount = line.money && line.grams ? `${formatPesos(line.money)} · unos ${gramsLabel(line.grams)}` : line.grams ? gramsLabel(line.grams) : null;
  return [amount, ...line.specs.map((item) => item.choice.toLowerCase())].filter(Boolean).join(" · ");
}

/** «$130 el kilo», «$48». */
export function priceTag(price: number, sale: Pick<SaleSettings, "sold_by">): string {
  return sale.sold_by === "kilo" ? `${formatPesos(price)} el kilo` : formatPesos(price);
}
