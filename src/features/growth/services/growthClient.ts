import { apiFetch } from "@/services/apiFetch";
import { leadFiltersQuery } from "@/features/growth/helpers/leadFiltersQuery";

import type { AiDraft } from "@/features/growth/interfaces/aiDraft";
import type {
  BoardZone,
  FollowUpInput,
  GrowthLead,
  LeadFilters,
  LeadOutcome,
  LeadRegistrationInput,
  LeadRegistrationResult,
  NewLeadInput,
  NewLeadResult,
} from "@/features/growth/interfaces/lead";
import type { GrowthMember, MemberInviteInput, MemberInviteResult, MemberPatch } from "@/features/growth/interfaces/member";
import type { GrowthMailbox, GrowthSettings, GrowthSettingsPatch, MailboxInput } from "@/features/growth/interfaces/settings";
import type { GrowthTemplate, TemplateDraft, TemplatePreview } from "@/features/growth/interfaces/template";
import type { SweepBatch, SweepFilters } from "@/features/growth/interfaces/sweep";
import type { SentWhatsapp, WhatsappDraft, WhatsappDraftInput } from "@/features/growth/interfaces/whatsapp";
import type { CsvImportInput, CsvImportResult, GrowthImport, ImportInput, ImportPreview } from "@/features/growth/interfaces/importJob";
import type { MapQuery } from "@/features/growth/interfaces/map";
import type { NearbyLead } from "@/features/growth/interfaces/lead";
import type { PlaceInput } from "@/features/growth/interfaces/leadPlace";
import type { LeadSearchQuery } from "@/features/growth/interfaces/leadSearch";
import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { VisitHours, VisitHoursSettings } from "@/features/growth/interfaces/visitHours";
import type { AskTlacoInput, TlacoAnswer, TodayFacts, TodayPlanText } from "@/features/growth/interfaces/tlacoAi";
import type { TestProspect } from "@/features/growth/interfaces/testProspect";
import type { WhatsappPaceInput, WhatsappPauseChoice } from "@/features/growth/interfaces/whatsappPace";

const BASE = "/api/growth";

export function leadsKey(filters: LeadFilters): string {
  return `${BASE}/leads?${leadFiltersQuery(filters)}`;
}

export const leadKey = (id: string) => `${BASE}/leads/${id}`;
/** Every filtered list page, so an action on one prospect refreshes whichever list the operator goes back to. */
export const isLeadsListKey = (key: unknown) => typeof key === "string" && key.startsWith(`${BASE}/leads?`);
export const engineKey = `${BASE}/settings`;
export const growthMeKey = `${BASE}/me`;
export const teamKey = `${BASE}/members`;
export const myDayKey = `${BASE}/my-day`;
export const importsKey = `${BASE}/imports`;
export const activationKey = (owner?: string) => `${BASE}/activation${owner ? `?owner=${encodeURIComponent(owner)}` : ""}`;
export const templatesKey = `${BASE}/templates`;
export const variantStatsKey = (step: string) => `${BASE}/templates/stats?step=${encodeURIComponent(step)}`;
export const funnelKey = (days: number) => `${BASE}/funnel?days=${days}`;

/** `keepalive` lets the save finish when a phone leaves the page for WhatsApp right after the tap. */
export async function patchLead(
  id: string,
  body: { outcome?: LeadOutcome; reason?: string; reply?: string; sent?: SentWhatsapp; snoozeDays?: number | null; phone?: string; email?: string; giro?: string; photos?: boolean; skip?: boolean },
  options?: { keepalive?: boolean },
): Promise<GrowthLead> {
  return (await apiFetch(leadKey(id), { method: "PATCH", body: JSON.stringify(body), keepalive: options?.keepalive })) as GrowthLead;
}

export async function saveSettings(patch: GrowthSettingsPatch): Promise<GrowthSettings> {
  return (await apiFetch(engineKey, { method: "PATCH", body: JSON.stringify(patch) })) as GrowthSettings;
}

export async function createMailbox(input: MailboxInput): Promise<GrowthMailbox> {
  return (await apiFetch(`${BASE}/mailboxes`, { method: "POST", body: JSON.stringify(input) })) as GrowthMailbox;
}

export async function updateMailbox(id: string, patch: { is_active?: boolean; daily_cap?: number }): Promise<GrowthMailbox> {
  return (await apiFetch(`${BASE}/mailboxes/${id}`, { method: "PATCH", body: JSON.stringify(patch) })) as GrowthMailbox;
}

export async function testMailbox(id: string): Promise<{ smtp: string; imap: string }> {
  return (await apiFetch(`${BASE}/mailboxes/${id}/test`, { method: "POST" })) as { smtp: string; imap: string };
}

export async function saveTemplate(draft: TemplateDraft): Promise<GrowthTemplate> {
  return (await apiFetch(templatesKey, { method: "POST", body: JSON.stringify(draft) })) as GrowthTemplate;
}

export async function setTemplateStatus(id: string, status: "active" | "paused"): Promise<GrowthTemplate> {
  return (await apiFetch(`${templatesKey}/${id}`, { method: "PATCH", body: JSON.stringify({ status }) })) as GrowthTemplate;
}

export async function setTemplatePage(id: string, page: ParaPage): Promise<GrowthTemplate> {
  return (await apiFetch(`${templatesKey}/${id}`, { method: "PATCH", body: JSON.stringify({ page }) })) as GrowthTemplate;
}

export async function previewTemplate(draft: TemplateDraft): Promise<TemplatePreview> {
  return (await apiFetch(`${templatesKey}/preview`, { method: "POST", body: JSON.stringify(draft) })) as TemplatePreview;
}

export async function createTelegramLink(): Promise<{ code: string; deepLink: string | null; expiresAt: string }> {
  return (await apiFetch(`${BASE}/telegram/link`, { method: "POST" })) as { code: string; deepLink: string | null; expiresAt: string };
}

export async function connectTelegramWebhook(): Promise<{ url: string }> {
  return (await apiFetch(`${BASE}/telegram/setup`, { method: "POST" })) as { url: string };
}

export async function confirmUnsubscribe(token: string): Promise<void> {
  await apiFetch(`/api/growth/unsubscribe?t=${encodeURIComponent(token)}`, { method: "POST" });
}

export async function createWhatsappDraft(id: string, body: WhatsappDraftInput): Promise<WhatsappDraft> {
  return (await apiFetch(`${leadKey(id)}/whatsapp`, { method: "POST", body: JSON.stringify(body) })) as WhatsappDraft;
}

export async function fetchSweep(filters: SweepFilters, exclude: string[]): Promise<SweepBatch> {
  return (await apiFetch(`${BASE}/sweep`, { method: "POST", body: JSON.stringify({ ...filters, exclude }) })) as SweepBatch;
}

export function boardKey(zone: BoardZone): string {
  const query = new URLSearchParams();
  if (zone.municipio) query.set("municipio", zone.municipio);
  if (zone.giro) query.set("giro", zone.giro);
  if (zone.owner) query.set("owner", zone.owner);
  if (zone.q) query.set("q", zone.q);
  return `${BASE}/board?${query.toString()}`;
}

/** The board and «Tu día» change together whenever a prospect moves. */
export const isBoardKey = (key: unknown) => typeof key === "string" && (key.startsWith(`${BASE}/board?`) || key === myDayKey);

export async function followUpLead(id: string, input: FollowUpInput): Promise<GrowthLead> {
  return (await apiFetch(`${leadKey(id)}/follow-up`, { method: "POST", body: JSON.stringify(input) })) as GrowthLead;
}

export async function createLead(input: NewLeadInput): Promise<NewLeadResult> {
  return (await apiFetch(`${BASE}/leads`, { method: "POST", body: JSON.stringify(input) })) as NewLeadResult;
}

export async function assignLeads(leadIds: string[], ownerId: string | null): Promise<{ moved: number }> {
  return (await apiFetch(`${BASE}/leads/assign`, { method: "POST", body: JSON.stringify({ leadIds, ownerId }) })) as { moved: number };
}

export async function inviteMember(input: MemberInviteInput): Promise<MemberInviteResult> {
  return (await apiFetch(teamKey, { method: "POST", body: JSON.stringify(input) })) as MemberInviteResult;
}

export async function updateMember(userId: string, patch: MemberPatch): Promise<GrowthMember> {
  return (await apiFetch(`${teamKey}/${userId}`, { method: "PATCH", body: JSON.stringify(patch) })) as GrowthMember;
}

export async function registerLead(id: string, input: LeadRegistrationInput): Promise<LeadRegistrationResult> {
  return (await apiFetch(`${leadKey(id)}/register`, { method: "POST", body: JSON.stringify(input) })) as LeadRegistrationResult;
}

export async function fetchClaimLink(id: string): Promise<{ url: string }> {
  return (await apiFetch(`${leadKey(id)}/claim-link`, { method: "POST" })) as { url: string };
}

export async function previewImport(input: ImportInput): Promise<ImportPreview> {
  return (await apiFetch(`${importsKey}/preview`, { method: "POST", body: JSON.stringify(input) })) as ImportPreview;
}

export async function startImport(input: ImportInput): Promise<GrowthImport> {
  return (await apiFetch(importsKey, { method: "POST", body: JSON.stringify(input) })) as GrowthImport;
}

export async function uploadCsv(input: CsvImportInput): Promise<CsvImportResult> {
  return (await apiFetch(`${importsKey}/csv`, { method: "POST", body: JSON.stringify(input) })) as CsvImportResult;
}

export function searchKey(query: LeadSearchQuery): string {
  const params = new URLSearchParams({ q: query.q });
  // ~10 m: walking a few steps should not ask again.
  if (query.point) {
    params.set("lat", query.point.lat.toFixed(4));
    params.set("lng", query.point.lng.toFixed(4));
  }
  if (query.contacted !== null) params.set("contactados", query.contacted ? "si" : "no");
  return `${BASE}/search?${params.toString()}`;
}

export const visitHoursKey = `${BASE}/visit-hours`;

export async function saveVisitHours(input: { hours: VisitHours; municipios: string[] }): Promise<VisitHoursSettings> {
  return (await apiFetch(visitHoursKey, { method: "PUT", body: JSON.stringify(input) })) as VisitHoursSettings;
}

export async function updateLeadPlace(id: string, input: PlaceInput): Promise<GrowthLead> {
  // Asking for its location leaves for WhatsApp right after the tap.
  return (await apiFetch(`${leadKey(id)}/place`, { method: "POST", body: JSON.stringify(input), keepalive: input.asked })) as GrowthLead;
}

/** Bounds rounded to ~100 m so small pans reuse the same cached request. */
export function mapKey(query: MapQuery): string {
  const params = new URLSearchParams({
    minLat: query.minLat.toFixed(3),
    minLng: query.minLng.toFixed(3),
    maxLat: query.maxLat.toFixed(3),
    maxLng: query.maxLng.toFixed(3),
  });
  if (query.giro) params.set("giro", query.giro);
  if (query.owner) params.set("owner", query.owner);
  return `${BASE}/map?${params.toString()}`;
}

export async function fetchNearby(lat: number, lng: number): Promise<NearbyLead[]> {
  return (await apiFetch(`${BASE}/nearby?lat=${lat}&lng=${lng}`)) as NearbyLead[];
}


/** A follow-up written by the AI from the lead's history and for the page it opens; the operator reviews it before sending. */
export async function fetchAiDraft(id: string, page: ParaPage | null): Promise<AiDraft> {
  return (await apiFetch(`${leadKey(id)}/ai-draft`, { method: "POST", body: JSON.stringify({ page }) })) as AiDraft;
}

/** Tlaco IA's words for the day's plan; the server falls back to the rules' text when the AI is busy. */
export async function fetchTodayPlanText(facts: TodayFacts): Promise<TodayPlanText> {
  return (await apiFetch(`${BASE}/assistant/today`, { method: "POST", body: JSON.stringify(facts) })) as TodayPlanText;
}

export async function askTlacoAi(input: AskTlacoInput): Promise<TlacoAnswer> {
  return (await apiFetch(`${BASE}/assistant/ask`, { method: "POST", body: JSON.stringify(input) })) as TlacoAnswer;
}

/** A fresh «Prueba de prospecto» of that giro; the previous test of the giro is erased. */
export async function openTestProspect(giro: string): Promise<TestProspect> {
  return (await apiFetch(`${BASE}/test-prospect`, { method: "POST", body: JSON.stringify({ giro }) })) as TestProspect;
}

export const whatsappPaceKey = `${BASE}/whatsapp-pace`;

export async function saveWhatsappPause(pause: WhatsappPauseChoice | null): Promise<WhatsappPaceInput> {
  return (await apiFetch(whatsappPaceKey, { method: "POST", body: JSON.stringify({ pause }) })) as WhatsappPaceInput;
}
