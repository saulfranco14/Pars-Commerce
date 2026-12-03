import { PARA_OBJECTION_LABEL } from "@/features/growth/constants/para";

import type { ParaObjection } from "@/features/growth/interfaces/para";

/** "jueves 30 de octubre", for visits asked for by day. */
export function visitDayLong(value: string): string {
  return new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${value}T00:00:00Z`)).replace(",", "");
}

export function parseObjection(raw: unknown): ParaObjection | null {
  const reason = (raw as { reason?: unknown } | null)?.reason;
  return typeof reason === "string" && Object.hasOwn(PARA_OBJECTION_LABEL, reason) ? (reason as ParaObjection) : null;
}
