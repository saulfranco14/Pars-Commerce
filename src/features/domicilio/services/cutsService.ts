import "server-only";

import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { num } from "@/features/domicilio/services/requestView";

import type { CutRow, CutsBoard, SealRow } from "@/features/domicilio/interfaces/payments";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const SHIFTS_SHOWN = 60;
/** Mexico City has no daylight saving since 2022. */
const MEXICO_OFFSET_MS = 6 * 3600_000;

interface ShiftRow {
  id: string;
  courier_id: string;
  zone_id: string;
  window_key: string;
  opened_at: string;
  closed_at: string | null;
  expected_cash: number | string | null;
  handed_in: number | string | null;
  difference: number | string | null;
  difference_reason: string | null;
  reviewed_at: string | null;
  review_note: string | null;
}

/** Monday 00:00 in Mexico City, as an instant. */
export function weekStart(now: Date): Date {
  const local = new Date(now.getTime() - MEXICO_OFFSET_MS);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const monday = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysSinceMonday);
  return new Date(monday + MEXICO_OFFSET_MS);
}

/** T08: every shift's cash, open ones first, and how many seals each person has left. */
export async function getCutsBoard(admin: SupabaseClient, now = new Date()): Promise<ServiceResult<CutsBoard>> {
  const db = deliveryDb(admin);
  const [{ data: shiftData, error }, { data: couriers }, { data: zones }, { data: rolls }] = await Promise.all([
    db.from("delivery_shifts").select("*").order("opened_at", { ascending: false }).limit(SHIFTS_SHOWN),
    db.from("delivery_couriers").select("user_id, display_name").neq("status", "baja"),
    db.from("delivery_zones").select("id, name"),
    db.from("delivery_seal_rolls").select("id, courier_id, prefix, first_number, last_number").order("created_at"),
  ]);
  if (error) return deliveryError(error);
  const shifts = (shiftData ?? []) as ShiftRow[];
  const courierRows = (couriers ?? []) as Array<{ user_id: string; display_name: string }>;
  const nameOf = new Map(courierRows.map((row) => [row.user_id, row.display_name]));
  const zoneOf = new Map(((zones ?? []) as Array<{ id: string; name: string }>).map((row) => [row.id, row.name]));
  const rollRows = (rolls ?? []) as Array<{ id: string; courier_id: string; prefix: string; first_number: number; last_number: number }>;

  const shiftIds = shifts.map((row) => row.id);
  const [{ data: entries }, { data: seals }] = await Promise.all([
    shiftIds.length ? db.from("delivery_cash_entries").select("shift_id, kind, amount").in("shift_id", shiftIds) : { data: [] },
    rollRows.length ? db.from("delivery_stop_seals").select("roll_id").in("roll_id", rollRows.map((row) => row.id)) : { data: [] },
  ]);
  const totals = new Map<string, Record<string, number>>();
  for (const entry of (entries ?? []) as Array<{ shift_id: string; kind: string; amount: number | string }>) {
    const sums = totals.get(entry.shift_id) ?? {};
    sums[entry.kind] = (sums[entry.kind] ?? 0) + num(entry.amount);
    totals.set(entry.shift_id, sums);
  }

  const rows: CutRow[] = shifts.map((shift) => {
    const sums = totals.get(shift.id) ?? {};
    const float = sums.fondo ?? 0;
    const paidBusinesses = -(sums.pago_negocio ?? 0) - (sums.devolucion_negocio ?? 0);
    const collected = sums.cobro_vecino ?? 0;
    const returned = -(sums.devolucion_vecino ?? 0);
    const carried = Math.round((float - paidBusinesses + collected - returned) * 100) / 100;
    return {
      id: shift.id,
      courierName: nameOf.get(shift.courier_id) ?? "Repartidor",
      zoneName: zoneOf.get(shift.zone_id) ?? "",
      windowKey: shift.window_key,
      openedAt: shift.opened_at,
      closedAt: shift.closed_at,
      float,
      paidBusinesses,
      collected,
      returned,
      expected: shift.closed_at ? num(shift.expected_cash) : carried,
      handedIn: shift.handed_in === null ? null : num(shift.handed_in),
      difference: shift.difference === null ? null : num(shift.difference),
      reason: shift.difference_reason,
      reviewedAt: shift.reviewed_at,
      reviewNote: shift.review_note,
    };
  });
  rows.sort((a, b) => Number(Boolean(a.closedAt)) - Number(Boolean(b.closedAt)));

  const since = weekStart(now).getTime();
  const thisWeek = rows.filter((row) => row.closedAt && new Date(row.closedAt).getTime() >= since);
  const usedByRoll = new Map<string, number>();
  for (const seal of (seals ?? []) as Array<{ roll_id: string }>) usedByRoll.set(seal.roll_id, (usedByRoll.get(seal.roll_id) ?? 0) + 1);
  const sealRows: SealRow[] = courierRows.flatMap((courier) => {
    const own = rollRows.filter((roll) => roll.courier_id === courier.user_id);
    if (!own.length) return [];
    const size = own.reduce((sum, roll) => sum + roll.last_number - roll.first_number + 1, 0);
    const used = own.reduce((sum, roll) => sum + (usedByRoll.get(roll.id) ?? 0), 0);
    const last = own[own.length - 1];
    return [{ courierName: courier.display_name, rolls: `${last.prefix}-${last.first_number} a ${last.prefix}-${last.last_number}`, used, left: size - used }];
  });

  return {
    ok: true,
    data: {
      onStreet: rows.filter((row) => !row.closedAt).reduce((sum, row) => sum + row.expected, 0),
      weekDifference: thisWeek.reduce((sum, row) => sum + (row.difference ?? 0), 0),
      closedThisWeek: thisWeek.length,
      shifts: rows,
      seals: sealRows,
    },
  };
}

export async function reviewShift(admin: SupabaseClient, actorId: string, shiftId: string, note: string | null): Promise<ServiceResult<null>> {
  const clean = note?.trim().slice(0, 200) || null;
  const { error } = await deliveryDb(admin).rpc("delivery_review_shift", { p_shift_id: shiftId, p_note: clean, p_actor_id: actorId });
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}
