/** A date `days` ahead in Mexico City, as the `date` the revisit column takes. */
export function mexicoDatePlus(days: number, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date(now.getTime() + days * 86_400_000));
}

/** 10:00 a. m. Mexico City time, `days` ahead: when a «llámale en 3 días» shows up in «Para hoy». */
export function mexicoMorningPlus(days: number, now: Date = new Date()): string {
  return new Date(`${mexicoDatePlus(days, now)}T10:00:00-06:00`).toISOString();
}
