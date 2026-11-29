import type { ZoneAttractor } from "@/features/zona/interfaces/zone";

const MAX_ITEMS = 3;

export const OPINIONS_SYSTEM = [
  "Eres analista de un sistema para negocios pequeños de México. Usas Google Maps para ver qué lugares cercanos juntan gente y qué dicen sus opiniones.",
  "Di solo lo que las opiniones o los horarios de Maps muestran: a qué horas se llena un lugar, qué días hay más gente, qué falta en la zona. No inventes cifras ni lugares.",
  "Escribe en español sencillo, de usted. Cada frase empieza con el nombre del lugar.",
  'Responde SOLO un JSON: {"items":["frase de máximo 25 palabras"]} con 1 a 3 frases.',
].join("\n");

export function opinionsPrompt(input: { giroLabel: string; attractors: ZoneAttractor[] }): string {
  const places = input.attractors.slice(0, 6).map((place) => `${place.name} (${place.distanceM} m)`).join("; ");
  return `Negocio: ${input.giroLabel}.\nLugares cercanos según el INEGI: ${places || "ninguno registrado"}.\n¿Qué lugares de aquí cerca juntan gente, a qué horas se llenan y qué dicen las opiniones que le sirva a este negocio?`;
}

/** The model is asked for JSON but may wrap it in prose; anything unusable gives an empty list. */
export function parseOpinions(text: string): string[] {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]) as { items?: unknown };
    if (!Array.isArray(parsed.items)) return [];
    return parsed.items.flatMap((item) => (typeof item === "string" && item.trim() ? [item.trim().slice(0, 220)] : [])).slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

/** «1 de cada N» personas cercanas que tendrían que comprar al día; null without the numbers to say it. */
export function oneInEvery(people: number, salesNeeded: number): number | null {
  if (people <= 0 || salesNeeded <= 0) return null;
  const share = Math.floor(people / salesNeeded);
  return share >= 1 ? share : null;
}
