import type { ShopSign } from "@/types/opening";

const SIGN_WIDTH = 256;
const ONE_LINE_MAX = 30;
const ONE_LINE_MIN = 20;
const TWO_LINES_MAX = 24;
const TWO_LINES_MIN = 13;

/** Approximate width in ems: capitals are wider than the rest. */
function ems(text: string): number {
  return [...text].reduce((total, char) => total + (/[A-ZÁÉÍÓÚÑ0-9&]/.test(char) ? 0.72 : 0.53), 0);
}

function clip(text: string): string {
  let clipped = text;
  while (ems(clipped) * TWO_LINES_MIN > SIGN_WIDTH) clipped = `${clipped.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  return clipped;
}

function splitNearMiddle(name: string): string[] {
  const words = name.split(" ");
  if (words.length < 2) return [name];
  const cuts = words.slice(1).map((_, index) => [words.slice(0, index + 1).join(" "), words.slice(index + 1).join(" ")]);
  return cuts.reduce((best, cut) => (Math.max(...cut.map(ems)) < Math.max(...best.map(ems)) ? cut : best));
}

/** The business name as it fits on the drawn shop sign: one line, or two when it is long. */
export function shopSign(rawName: string): ShopSign {
  const name = rawName.trim().replace(/\s+/g, " ") || "Tu negocio";
  const oneLine = Math.floor(SIGN_WIDTH / ems(name));
  if (oneLine >= ONE_LINE_MIN) return { lines: [name], size: Math.min(ONE_LINE_MAX, oneLine) };
  const lines = splitNearMiddle(name).map(clip);
  const size = Math.floor(SIGN_WIDTH / Math.max(...lines.map(ems)));
  return { lines, size: Math.max(TWO_LINES_MIN, Math.min(TWO_LINES_MAX, size)) };
}
