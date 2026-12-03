import { internalError } from "@/features/growth/services/growthDb";
import { LEAD_COLUMNS, canActOn } from "@/features/growth/services/leadService";
import { parsePoint } from "@/features/growth/helpers/geoPoint";
import { sanitizeStorePrefs } from "@/features/growth/helpers/paraStore";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthLead } from "@/features/growth/interfaces/lead";
import type { PlaceInput } from "@/features/growth/interfaces/leadPlace";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const REFERENCE_MAX = 160;
const NOT_FOUND = { ok: false, error: { code: "not_found", message: "El prospecto ya no existe." } } as const;


/** Moves the point, saves the reference or records that its location was asked for. Each leaves its own line in the history. */
export async function updateLeadPlace(db: GrowthDb, actor: GrowthActor, leadId: string, input: PlaceInput): Promise<ServiceResult<GrowthLead>> {
  if (!(await canActOn(db, actor, leadId))) return NOT_FOUND;
  const wantsMove = input.lat !== undefined || input.lng !== undefined;
  const point = wantsMove ? parsePoint(input.lat, input.lng) : null;
  if (wantsMove && !point) return { ok: false, error: { code: "validation", message: "No pudimos leer esa ubicación. Intenta de nuevo." } };
  const reference = typeof input.reference === "string" ? input.reference.trim().replace(/\s+/g, " ").slice(0, REFERENCE_MAX) : undefined;
  if (!point && reference === undefined && !input.asked) return { ok: false, error: { code: "validation", message: "Nada que cambiar." } };

  const { data: current, error: readError } = await db.from("growth_leads").select("lat, lng, reference").eq("id", leadId).maybeSingle();
  if (readError) return internalError(readError.message);
  if (!current) return NOT_FOUND;

  const now = new Date().toISOString();
  const fields: Record<string, unknown> = { last_activity_at: now, updated_at: now };
  const events: Array<{ type: string; payload: Record<string, unknown> }> = [];
  if (point) {
    Object.assign(fields, point, { place_fixed_at: now });
    events.push({ type: "place_moved", payload: { previous: { lat: current.lat, lng: current.lng }, ...point } });
  }
  if (reference !== undefined && reference !== (current.reference ?? "")) {
    fields.reference = reference || null;
    events.push({ type: "reference_set", payload: { text: reference } });
  }
  if (input.asked) events.push({ type: "location_asked", payload: {} });

  const { data, error } = await db.from("growth_leads").update(fields).eq("id", leadId).select(LEAD_COLUMNS).maybeSingle();
  if (error) return internalError(error.message);
  if (!data) return NOT_FOUND;
  if (events.length) await db.from("growth_lead_events").insert(events.map((event) => ({ ...event, lead_id: leadId, actor: "operator", actor_user_id: actor.userId })));
  return { ok: true, data: data as GrowthLead };
}

/** «Sin foto»: no giro fits this business, so its store and its ads go with its color instead of a photo. */
export async function setLeadPhotos(db: GrowthDb, actor: GrowthActor, leadId: string, photos: boolean): Promise<ServiceResult<GrowthLead>> {
  if (!(await canActOn(db, actor, leadId))) return NOT_FOUND;
  const { data: current, error: readError } = await db.from("growth_leads").select("store_prefs").eq("id", leadId).maybeSingle();
  if (readError) return internalError(readError.message);
  if (!current) return NOT_FOUND;
  const prefs = { ...sanitizeStorePrefs(current.store_prefs), photos };
  const { data, error } = await db.from("growth_leads").update({ store_prefs: prefs, updated_at: new Date().toISOString() }).eq("id", leadId).select(LEAD_COLUMNS).maybeSingle();
  if (error) return internalError(error.message);
  if (!data) return NOT_FOUND;
  await db.from("growth_lead_events").insert({ lead_id: leadId, type: "photos_changed", actor: "operator", actor_user_id: actor.userId, payload: { photos } });
  return { ok: true, data: data as GrowthLead };
}
