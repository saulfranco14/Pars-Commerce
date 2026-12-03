import { formatDayTime, mexicoDayKey } from "@/features/growth/helpers/leadPipeline";

import type { LeadSearchAction, LeadSearchHit, TextPart } from "@/features/growth/interfaces/leadSearch";

const WORDS_MAX = 6;
const ACCENTS = /[̀-ͯ]/g;
// Words people add to an address that DENUE may write another way («Av.», «Avenida», «Calle»).
const FILLER = new Set(["c", "calle", "av", "avenida", "col", "colonia", "num", "numero", "no", "de", "del", "la", "el", "los", "las", "y", "en", "a"]);

export function fold(text: string): string {
  return text.toLocaleLowerCase("es-MX").normalize("NFD").replace(ACCENTS, "");
}

/** «Lupita, amanecer Neza» → ["lupita", "amanecer", "neza"]. A phone with spaces stays one number. */
export function searchWords(raw: string): string[] {
  const text = fold(raw).slice(0, 80);
  const digits = text.replace(/\D/g, "");
  if (digits.length >= 7 && !/[a-z]/.test(text)) return [digits.slice(-10)];
  const words = [...new Set(text.split(/[^a-z0-9]+/).filter(Boolean))];
  const useful = words.filter((word) => !FILLER.has(word));
  return (useful.length ? useful : words).slice(0, WORDS_MAX);
}

/** Marks what matched, whatever the accents: «Taquería **Lupita**». */
export function highlight(text: string, words: string[]): TextPart[] {
  // Folded letter by letter, so positions are the original's.
  const folded = [...text].map((char) => fold(char).charAt(0) || char).join("");
  const marks = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (let at = folded.indexOf(word); at >= 0 && word; at = folded.indexOf(word, at + word.length)) marks.fill(true, at, at + word.length);
  }
  const parts: TextPart[] = [];
  [...text].forEach((char, index) => {
    const last = parts[parts.length - 1];
    if (last && last.match === marks[index]) last.text += char;
    else parts.push({ text: char, match: marks[index] });
  });
  return parts;
}

export function distanceLabel(meters: number | null): string | null {
  if (meters === null) return null;
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** Straight line between two points; enough to say what is close. */
export function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.asin(Math.sqrt(h)));
}

/** «hoy», «ayer», «el 24 de nov» */
export function dayWord(iso: string, now: Date = new Date()): string {
  const key = mexicoDayKey(new Date(iso));
  if (key === mexicoDayKey(now)) return "hoy";
  if (key === mexicoDayKey(new Date(now.getTime() - 86_400_000))) return "ayer";
  return `el ${new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short" }).format(new Date(iso)).replace(".", "")}`;
}

type StateHit = Pick<LeadSearchHit, "stage" | "last_whatsapp_at" | "appointment_at">;

/** Where it stands, in a few words. */
export function searchState(hit: StateHit, now: Date = new Date()): string {
  const wrote = hit.last_whatsapp_at ? `Le escribiste ${dayWord(hit.last_whatsapp_at, now)}` : null;
  switch (hit.stage) {
    case "nuevo":
    case "sin_contacto":
      return "Sin contactar";
    case "conversando":
      return "Te contestó";
    case "caliente":
      return "Abrió su página";
    case "cita":
      return hit.appointment_at ? `Cita: ${formatDayTime(hit.appointment_at)}` : "Con cita";
    case "registrado":
      return "Ya está en Tlaco";
    case "descartado":
      return "Está de baja";
    case "sin_respuesta":
      return wrote ? `${wrote} y no contestó` : "No contestó";
    default:
      return wrote ?? "Contactado";
  }
}

/** The one move each row offers besides the route. */
export function searchAction(hit: Pick<LeadSearchHit, "stage" | "phone_e164" | "phone_status">): LeadSearchAction {
  const reachable = Boolean(hit.phone_e164) && hit.phone_status !== "equivocado";
  if (!reachable || hit.stage === "registrado" || hit.stage === "descartado" || hit.stage === "cita") return { kind: "open", label: "Abrir", main: hit.stage === "cita" };
  if (hit.stage === "conversando") return { kind: "open", label: "Contestar", main: true };
  if (hit.stage === "contactado" || hit.stage === "sin_respuesta" || hit.phone_status === "sin_whatsapp") return { kind: "call", label: "Llamar", main: false };
  return { kind: "open", label: "Escribir", main: hit.stage === "caliente" };
}
