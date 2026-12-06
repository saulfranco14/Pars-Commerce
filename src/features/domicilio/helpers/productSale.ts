import { KILO_GRAMS, SALE_PRESETS } from "@/features/domicilio/constants/deliveryGiros";

import type { SaleSettings } from "@/features/domicilio/interfaces/business";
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

const KILO_UNITS = new Set(["kg", "kilo", "kilos", "kilogramo"]);
export const MAX_SPEC_GROUPS = 5;
export const MAX_SPEC_CHOICES = 12;
export const MAX_WEIGHT_G = 50000;

/** What a catalog product starts with: its preset by name, or ¼ to 2 kg when its unit is the kilo. */
export function defaultSale(product: { name: string; unit: string | null }): SaleSettings {
  const preset = SALE_PRESETS[product.name] ?? {};
  const byKilo = KILO_UNITS.has((product.unit ?? "").trim().toLowerCase());
  return {
    sold_by: byKilo ? "kilo" : "pieza",
    gram_options: byKilo ? [...(preset.gramOptions ?? KILO_GRAMS)] : [],
    by_money: byKilo && Boolean(preset.byMoney),
    weight_g: byKilo ? null : (preset.weightG ?? null),
    specs: (preset.specs ?? []).map((group) => ({ ...group, choices: [...group.choices] })),
    allow_note: true,
  };
}

/** First problem in how a product is sold, with the same limits as delivery_product_details. */
export function saleProblem(sale: SaleSettings): string | null {
  if (sale.sold_by === "kilo") {
    if (sale.gram_options.length === 0) return "Elige al menos una cantidad.";
    if (sale.gram_options.some((grams) => !Number.isInteger(grams) || grams < MIN_GRAMS || grams > MAX_GRAMS)) return "Las cantidades van de 50 g a 20 kg.";
  } else if (sale.gram_options.length > 0 || sale.by_money) {
    return "Sólo lo que se vende por kilo se pide en gramos o por dinero.";
  }
  if (sale.weight_g !== null && (!Number.isInteger(sale.weight_g) || sale.weight_g < 1 || sale.weight_g > MAX_WEIGHT_G)) return "El peso va de 1 g a 50 kg.";
  if (sale.specs.length > MAX_SPEC_GROUPS) return `Hasta ${MAX_SPEC_GROUPS} preguntas por producto.`;
  const labels = new Set<string>();
  for (const group of sale.specs) {
    const label = group.label.trim();
    if (label.length < 1 || label.length > 40) return "Cada pregunta lleva un nombre corto.";
    if (labels.has(label)) return `«${label}» está repetida.`;
    labels.add(label);
    const choices = group.choices.map((choice) => choice.trim());
    if (choices.length < 2 || choices.length > MAX_SPEC_CHOICES) return `«${label}» necesita de 2 a ${MAX_SPEC_CHOICES} opciones.`;
    if (choices.some((choice) => choice.length < 1 || choice.length > 40)) return `Las opciones de «${label}» llevan un nombre corto.`;
    if (new Set(choices).size !== choices.length) return `«${label}» tiene una opción repetida.`;
  }
  return null;
}

/** «Entera, aplanada, en fajitas o molida»: the first question's choices, as the shop would say them. */
export function choicesPhrase(sale: Pick<SaleSettings, "specs">): string | null {
  const choices = sale.specs[0]?.choices.map((choice, index) => (index === 0 ? choice : choice.charAt(0).toLowerCase() + choice.slice(1)));
  if (!choices?.length) return null;
  return choices.length === 1 ? choices[0] : `${choices.slice(0, -1).join(", ")} o ${choices.at(-1)!.charAt(0).toLowerCase()}${choices.at(-1)!.slice(1)}`;
}
