import type { ReportCause, SalesNumbers } from "@/features/ventas/interfaces/weekReport";
import type { ZoneSnapshot } from "@/features/zona/interfaces/zone";

export const NARRATIVE_SYSTEM = [
  "Eres el analista de ventas de un negocio pequeño de México. Recibes hechos ya calculados y los dices en palabras sencillas, de usted.",
  "Usa solo los números que vienen en los hechos, escritos igual. No inventes cifras, porcentajes ni nombres.",
  "Lo que pasó afuera (clima, competencia, fechas) solo coincide: nunca digas que lo causó. Prohibido «causó», «por culpa de», «debido a».",
  'Responde SOLO un JSON: {"verdict":"máximo 14 palabras: cuánto subió o bajó y por qué","sub":"máximo 20 palabras: lo segundo más importante"}',
].join("\n");

export interface NarrativeFacts {
  sales: SalesNumbers;
  causes: ReportCause[];
  zone: ZoneSnapshot | null;
}

export function narrativePrompt({ sales, causes, zone }: NarrativeFacts): string {
  const facts = {
    vendio: sales.total,
    semanaAnterior: sales.previousTotal,
    cambioPorciento: sales.change,
    ventas: sales.orders,
    ventasAntes: sales.previousOrders,
    ticket: sales.ticket,
    ticketAntes: sales.previousTicket,
    hallazgos: causes.filter((cause) => cause.level !== "descartado").slice(0, 4).map((cause) => ({ tipo: cause.level, texto: cause.text })),
    nuevosCerca: zone?.newPlaces.map((place) => `${place.name} a ${place.distanceM} m`) ?? [],
  };
  return `Hechos de la semana:\n${JSON.stringify(facts)}`;
}

/** Every figure the model may write: the facts' numbers, as written in the facts. */
export function allowedNumbers({ sales, causes, zone }: NarrativeFacts): Set<string> {
  const values = [sales.total, sales.previousTotal, sales.change, sales.change == null ? null : Math.abs(sales.change), sales.orders, sales.previousOrders, sales.ticket, sales.previousTicket, Math.abs(sales.previousOrders - sales.orders)];
  for (const place of zone?.newPlaces ?? []) values.push(place.distanceM);
  const allowed = new Set(values.filter((value): value is number => value != null).map((value) => String(Math.round(value))));
  for (const cause of causes) for (const match of cause.text.matchAll(/\d[\d,.]*/g)) allowed.add(normalize(match[0]));
  return allowed;
}

function normalize(raw: string): string {
  return String(Math.round(Number(raw.replace(/,/g, "").replace(/\.(\d{1,2})$/, ".$1"))));
}

const CAUSAL = /\b(caus[óo]|causa de|por culpa|debido a)\b/i;

/** The model's text only if it is short, causal-free and every number in it is one of the facts. */
export function acceptNarrative(text: string, allowed: Set<string>): { verdict: string; sub: string } | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as { verdict?: unknown; sub?: unknown };
    if (typeof parsed.verdict !== "string" || typeof parsed.sub !== "string") return null;
    const verdict = parsed.verdict.trim(), sub = parsed.sub.trim();
    if (!verdict || verdict.length > 140 || sub.length > 180) return null;
    if (CAUSAL.test(verdict) || CAUSAL.test(sub)) return null;
    const numbers = `${verdict} ${sub}`.match(/\d[\d,.]*/g) ?? [];
    if (numbers.some((raw) => !allowed.has(normalize(raw)))) return null;
    return { verdict, sub };
  } catch {
    return null;
  }
}
