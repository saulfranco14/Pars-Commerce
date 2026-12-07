import { MIN_SEALS } from "@/features/domicilio/constants/delivery";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CutRow, SealRow } from "@/features/domicilio/interfaces/payments";

type Tone = "success" | "warning" | "danger" | "info" | "neutral";

const day = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", timeZone: "America/Mexico_City" });

/** «−$20» rather than «$-20». */
export const signedPesos = (value: number) => (value < 0 ? `−${formatPesos(-value)}` : formatPesos(value));

/** «vie 4» for the shift column. */
export const shiftDay = (at: string) => day.format(new Date(at)).replace(".", "");

/** En turno, Cuadra, or what is missing until someone reviews it. */
export function cutState(row: CutRow): { label: string; tone: Tone } {
  if (!row.closedAt) return { label: "En turno", tone: "info" };
  const difference = row.difference ?? 0;
  if (Math.abs(difference) < 0.01) return { label: "Cuadra", tone: "success" };
  if (row.reviewedAt) return { label: "Revisado", tone: "neutral" };
  return difference < 0 ? { label: `Falta ${formatPesos(-difference)}`, tone: "danger" } : { label: `Sobra ${formatPesos(difference)}`, tone: "warning" };
}

export const needsReview = (row: CutRow) => Boolean(row.closedAt) && !row.reviewedAt && Math.abs(row.difference ?? 0) >= 0.01;

export function sealState(row: SealRow): { label: string; tone: Tone } {
  return row.left < MIN_SEALS ? { label: "Darle otro rollo", tone: "warning" } : { label: "Bien", tone: "success" };
}
