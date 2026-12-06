import "server-only";

import { buildStaffUsername, isValidLoginIdentifier, loginIdentifierToEmail, staffUsernameOf } from "@/lib/auth/staffLogin";
import { generateStaffPassword } from "@/lib/auth/staffPassword";
import { normalizeMexicanPhone } from "@/lib/phone";

import { deliveryDb, deliveryError } from "@/features/domicilio/services/deliveryDb";
import { localPhone } from "@/features/domicilio/services/customerService";
import { num } from "@/features/domicilio/services/requestView";

import type { ApplicationStatus, CourierApplication, CouriersBoard, CourierRow, NewCourierInput, SealRollInput } from "@/features/domicilio/interfaces/courierAdmin";
import type { CourierVehicle } from "@/features/domicilio/interfaces/request";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";
import type { SupabaseClient } from "@supabase/supabase-js";

const VEHICLES: CourierVehicle[] = ["pie", "bici", "moto", "auto"];
const STATUSES: ApplicationStatus[] = ["en_lista", "contactado", "aprobado", "activo", "no_por_ahora", "salio"];
const fail = (code: "not_found" | "validation" | "conflict", message: string): ServiceResult<never> => ({ ok: false, error: { code, message } });

/** Repartidores: who delivers, their seals and shift, and the waiting list. */
export async function getCouriersBoard(admin: SupabaseClient): Promise<ServiceResult<CouriersBoard>> {
  const db = deliveryDb(admin);
  const [{ data: couriers, error }, { data: shifts }, { data: applications }, { data: zones }] = await Promise.all([
    db.from("delivery_couriers").select("user_id, display_name, phone_e164, vehicle, relation, status, plates, paused_at").order("display_name"),
    db.from("delivery_shifts").select("id, courier_id, zone_id").is("closed_at", null),
    db.from("delivery_courier_applications").select("*").not("status", "in", "(activo,salio)").order("created_at"),
    db.from("delivery_zones").select("id, name"),
  ]);
  if (error) return deliveryError(error);
  const zoneName = new Map(((zones ?? []) as Array<{ id: string; name: string }>).map((zone) => [zone.id, zone.name]));
  const shiftRows = (shifts ?? []) as Array<{ id: string; courier_id: string; zone_id: string }>;
  const rows = (couriers ?? []) as Array<{ user_id: string; display_name: string; phone_e164: string; vehicle: CourierVehicle; relation: CourierRow["relation"]; status: CourierRow["status"]; plates: string | null; paused_at: string | null }>;
  const { data: users } = await admin.from("profiles").select("id, email").in("id", rows.map((row) => row.user_id));
  const emailOf = new Map(((users ?? []) as Array<{ id: string; email: string | null }>).map((user) => [user.id, user.email]));

  const board: CourierRow[] = await Promise.all(
    rows.map(async (row) => {
      const shift = shiftRows.find((item) => item.courier_id === row.user_id);
      const [{ data: seals }, cash] = await Promise.all([
        db.rpc("delivery_seals_left", { p_courier_id: row.user_id }),
        shift ? db.rpc("delivery_cash_in_hand", { p_shift_id: shift.id }) : Promise.resolve({ data: 0 }),
      ]);
      const email = emailOf.get(row.user_id) ?? null;
      return {
        userId: row.user_id,
        name: row.display_name,
        phone: localPhone(row.phone_e164),
        email: staffUsernameOf(email) ?? email,
        vehicle: row.vehicle,
        relation: row.relation,
        status: row.status,
        plates: row.plates,
        sealsLeft: Number(seals ?? 0),
        paused: Boolean(row.paused_at),
        onShift: shift ? { zoneName: zoneName.get(shift.zone_id) ?? "", cashInHand: num(cash.data as number) } : null,
      };
    }),
  );

  const { data: cells } = await db.from("delivery_zone_cells").select("cell, zone_id");
  const zoneOfCell = new Map(((cells ?? []) as Array<{ cell: string; zone_id: string }>).map((row) => [row.cell, row.zone_id]));
  return {
    ok: true,
    data: {
      couriers: board,
      applications: ((applications ?? []) as Array<{ id: string; full_name: string; phone_e164: string; vehicle: CourierVehicle; cells: string[]; shifts: string[]; status: ApplicationStatus; created_at: string }>).map(
        (row): CourierApplication => ({
          id: row.id,
          fullName: row.full_name,
          phone: localPhone(row.phone_e164),
          vehicle: row.vehicle,
          zones: [...new Set(row.cells.map((cell) => zoneName.get(zoneOfCell.get(cell) ?? "") ?? "").filter(Boolean))],
          shifts: row.shifts,
          status: row.status,
          createdAt: row.created_at,
        }),
      ),
    },
  };
}

async function userIdForEmail(admin: SupabaseClient, email: string): Promise<string | null> {
  const { data: profile } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (profile) return (profile as { id: string }).id;
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  return data?.users.find((user) => user.email?.toLowerCase() === email)?.id ?? null;
}

/**
 * Gives someone the courier app. With an existing account they keep their password; otherwise Tlaco creates
 * one (a username when there is no email) and shows the password once, to hand it over in person.
 */
export async function createCourier(admin: SupabaseClient, input: NewCourierInput): Promise<ServiceResult<{ userId: string; login: string; password: string | null }>> {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 60) return fail("validation", "Escribe su nombre.");
  const phone = normalizeMexicanPhone(input.phone);
  if (!phone) return fail("validation", "Escribe los 10 números de su teléfono.");
  if (!VEHICLES.includes(input.vehicle)) return fail("validation", "Elige cómo se mueve.");
  const typed = input.email.trim().toLowerCase();
  if (typed && !isValidLoginIdentifier(typed)) return fail("validation", "Escribe un correo o un usuario sin espacios.");
  const login = typed || buildStaffUsername(name, phone.slice(-4));
  const email = loginIdentifierToEmail(login);

  let userId = await userIdForEmail(admin, email);
  let password: string | null = null;
  if (!userId) {
    password = generateStaffPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name } });
    if (error || !data.user) return fail("conflict", "No pudimos crear su cuenta. Intenta con otro usuario.");
    userId = data.user.id;
    await admin.from("profiles").upsert({ id: userId, email, display_name: name }, { onConflict: "id" });
  }

  const db = deliveryDb(admin);
  const { error } = await db.from("delivery_couriers").insert({
    user_id: userId,
    application_id: input.applicationId,
    display_name: name,
    phone_e164: phone,
    relation: input.relation,
    vehicle: input.vehicle,
    plates: input.plates?.trim() || null,
    status: input.relation === "externo" ? "suspendido" : "activo",
  });
  if (error) return /duplicate|unique/i.test(error.message) ? fail("conflict", "Esa cuenta ya reparte con Tlaco.") : deliveryError(error);
  if (input.applicationId) await db.from("delivery_courier_applications").update({ status: "activo", updated_at: new Date().toISOString() }).eq("id", input.applicationId);
  return { ok: true, data: { userId, login: staffUsernameOf(email) ?? email, password } };
}

export async function giveSealRoll(admin: SupabaseClient, actorId: string, courierId: string, input: SealRollInput): Promise<ServiceResult<{ sealsLeft: number }>> {
  const prefix = input.prefix.trim().toUpperCase();
  if (!/^[A-Z]{1,2}$/.test(prefix)) return fail("validation", "La letra del rollo es una o dos letras, como A.");
  if (!Number.isInteger(input.first) || !Number.isInteger(input.last) || input.first < 1 || input.last < input.first) return fail("validation", "Escribe del primero al último folio.");
  if (input.last - input.first >= 1000) return fail("validation", "Un rollo tiene hasta 1,000 sellos.");
  const db = deliveryDb(admin);
  const { error } = await db.rpc("delivery_give_seal_roll", { p_courier_id: courierId, p_prefix: prefix, p_first: input.first, p_last: input.last, p_actor_id: actorId });
  if (error) return deliveryError(error);
  const { data } = await db.rpc("delivery_seals_left", { p_courier_id: courierId });
  return { ok: true, data: { sealsLeft: Number(data ?? 0) } };
}

export async function setApplicationStatus(admin: SupabaseClient, applicationId: string, status: ApplicationStatus): Promise<ServiceResult<null>> {
  if (!STATUSES.includes(status)) return fail("validation", "Elige un estado.");
  const { error } = await deliveryDb(admin).from("delivery_courier_applications").update({ status, updated_at: new Date().toISOString() }).eq("id", applicationId);
  if (error) return deliveryError(error);
  return { ok: true, data: null };
}

export async function setCourierStatus(admin: SupabaseClient, courierId: string, status: CourierRow["status"]): Promise<ServiceResult<null>> {
  if (!["activo", "suspendido", "baja"].includes(status)) return fail("validation", "Elige un estado.");
  const { error } = await deliveryDb(admin).from("delivery_couriers").update({ status, updated_at: new Date().toISOString() }).eq("user_id", courierId);
  if (error) return /delivery_couriers_contract/.test(error.message) ? fail("conflict", "Alguien de fuera necesita su contrato firmado para repartir.") : deliveryError(error);
  return { ok: true, data: null };
}
