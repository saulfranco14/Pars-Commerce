import type { ChosenSpec, ProductSale, SpecGroup } from "@/features/domicilio/interfaces/productSale";

const FRACTIONS: Record<number, string> = { 250: "¼", 500: "½", 750: "¾" };
const round = (value: number) => Math.round(value * 100) / 100;

/** «250 g», «½ kg», «1½ kg», «1.2 kg». */
export function gramsLabel(grams: number): string {
  const kilos = Math.floor(grams / 1000);
  const rest = grams % 1000;
  if (kilos === 0) return rest === 500 || rest === 750 ? `${FRACTIONS[rest]} kg` : `${grams} g`;
  if (rest === 0) return `${kilos} kg`;
  if (FRACTIONS[rest]) return `${kilos}${FRACTIONS[rest]} kg`;
  return `${(grams / 1000).toLocaleString("es-MX", { maximumFractionDigits: 2 })} kg`;
}

export function priceForGrams(pricePerKilo: number, grams: number): number {
  return round((pricePerKilo * grams) / 1000);
}

/** What the money buys, rounded to 5 g: «$20 de tortilla» at $24 the kilo is about 835 g. */
export function gramsForMoney(pricePerKilo: number, pesos: number): number {
  return Math.round((pesos / pricePerKilo) * 200) * 5;
}

export const MIN_GRAMS = 50;
export const MAX_GRAMS = 20000;
export const MAX_NOTE = 200;

/** Every group with one choice needs an answer; choices must be the business's own. Returns the first problem. */
export function specsProblem(groups: SpecGroup[], chosen: ChosenSpec[]): string | null {
  for (const group of groups) {
    const picked = chosen.filter((item) => item.label === group.label);
    if (picked.some((item) => !group.choices.includes(item.choice))) return `Elige una opción válida en «${group.label}».`;
    if (!group.multiple && picked.length !== 1) return `Elige cómo quieres «${group.label}».`;
  }
  if (chosen.some((item) => !groups.some((group) => group.label === item.label))) return "Esa opción ya no está disponible.";
  return null;
}

/** A weighed line is quantity 1 and costs the grams asked; a piece costs its price. */
export function linePrice(sale: Pick<ProductSale, "sold_by">, price: number, grams: number | null): number | null {
  if (sale.sold_by === "kilo") {
    if (grams === null || grams < MIN_GRAMS || grams > MAX_GRAMS) return null;
    return priceForGrams(price, grams);
  }
  return grams === null ? price : null;
}

/** «Pechuga · ¾ kg · Aplanada, Sin piel». */
export function lineSummary(name: string, grams: number | null, chosen: ChosenSpec[]): string {
  return [name, grams ? gramsLabel(grams) : null, chosen.map((item) => item.choice).join(", ") || null].filter(Boolean).join(" · ");
}
