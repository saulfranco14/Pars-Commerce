import {
  WHATSAPP_HOURLY_CAP,
  WHATSAPP_LONG_PAUSE_HOURS,
  WHATSAPP_MIN_GAP_SECONDS,
  WHATSAPP_RETURN_STEP,
} from "@/features/growth/constants/whatsappPace";

import type { WhatsappPace, WhatsappPaceInput, WhatsappPauseChoice } from "@/features/growth/interfaces/whatsappPace";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

/** Daily cap: the person's goal, or less for a few days after a long pause. */
export function dailyCapAfterPause(goal: number, pausedAt: string | null, pausedUntil: string | null, now: Date): number {
  if (!pausedAt || !pausedUntil) return goal;
  const start = new Date(pausedAt).getTime();
  const end = new Date(pausedUntil).getTime();
  if (end > now.getTime() || end - start < WHATSAPP_LONG_PAUSE_HOURS * HOUR_MS) return goal;
  const daysBack = Math.floor((now.getTime() - end) / DAY_MS);
  return Math.min(goal, WHATSAPP_RETURN_STEP * (daysBack + 1));
}

export function whatsappPace(input: WhatsappPaceInput, now: Date = new Date()): WhatsappPace {
  const dailyCap = dailyCapAfterPause(Math.max(1, input.dailyGoal), input.pausedAt, input.pausedUntil, now);
  const hourAgo = now.getTime() - HOUR_MS;
  const lastHour = input.recent.map((at) => new Date(at).getTime()).filter((at) => at > hourAgo).sort((a, b) => b - a);
  const base = { dailyCap, sentToday: input.sentToday, hourCap: WHATSAPP_HOURLY_CAP, sentLastHour: lastHour.length, returning: dailyCap < input.dailyGoal };

  if (input.pausedUntil && new Date(input.pausedUntil).getTime() > now.getTime()) {
    return { ...base, blocked: "pause", waitUntil: new Date(input.pausedUntil) };
  }
  if (input.sentToday >= dailyCap) return { ...base, blocked: "day", waitUntil: null };
  if (lastHour.length >= WHATSAPP_HOURLY_CAP) {
    return { ...base, blocked: "hour", waitUntil: new Date(lastHour[WHATSAPP_HOURLY_CAP - 1] + HOUR_MS) };
  }
  const gapEnds = lastHour.length ? lastHour[0] + WHATSAPP_MIN_GAP_SECONDS * 1000 : 0;
  return { ...base, blocked: null, waitUntil: gapEnds > now.getTime() ? new Date(gapEnds) : null };
}

/** Seconds left until `until`, never negative. */
export function secondsUntil(until: Date | null, now: Date = new Date()): number {
  return until ? Math.max(0, Math.ceil((until.getTime() - now.getTime()) / 1000)) : 0;
}

/** «0:48», «12:05». */
export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Mexico City has no DST since 2022, so a local hour is always UTC−6. */
function mexicoDayAt(now: Date, addDays: number, hour: number): Date {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(now);
  const midnight = new Date(`${day}T00:00:00-06:00`).getTime();
  return new Date(midnight + addDays * DAY_MS + hour * HOUR_MS);
}

/** When a pause the person picked ends. «Hasta mañana» opens at 9:00 a. m. Mexico City time. */
export function pauseEnd(choice: WhatsappPauseChoice, now: Date = new Date()): Date {
  if (choice === "hour") return new Date(now.getTime() + HOUR_MS);
  if (choice === "tomorrow") return mexicoDayAt(now, 1, 9);
  if (choice === "3days") return mexicoDayAt(now, 3, 9);
  return mexicoDayAt(now, 7, 9);
}

/** «2:00 p. m.» today, or «mañana 9:00 a. m.», or «el viernes 5 de dic». */
export function formatPauseEnd(until: Date, now: Date = new Date()): string {
  const zone = { timeZone: "America/Mexico_City" } as const;
  const time = new Intl.DateTimeFormat("es-MX", { ...zone, hour: "numeric", minute: "2-digit" }).format(until);
  const dayOf = (date: Date) => new Intl.DateTimeFormat("en-CA", zone).format(date);
  if (dayOf(until) === dayOf(now)) return `las ${time}`;
  if (dayOf(until) === dayOf(new Date(now.getTime() + DAY_MS))) return `mañana a las ${time}`;
  return `el ${new Intl.DateTimeFormat("es-MX", { ...zone, weekday: "long", day: "numeric", month: "short" }).format(until)}`;
}

/** Why nothing goes out now, in one sentence for the sweep, the mini app and Telegram. */
export function whatsappBlockMessage(pace: WhatsappPace, now: Date = new Date()): string {
  if (pace.blocked === "pause" && pace.waitUntil) return `Tu WhatsApp está en pausa hasta ${formatPauseEnd(pace.waitUntil, now)}. Hoy toca llamar y visitar.`;
  if (pace.blocked === "day") return `Ya mandaste ${pace.dailyCap} hoy, tu tope del día. Mañana sigues; hoy toca llamar y visitar.`;
  if (pace.blocked === "hour" && pace.waitUntil) return `Ya van ${pace.hourCap} en esta hora. Sigues a ${formatPauseEnd(pace.waitUntil, now)}.`;
  return "";
}
