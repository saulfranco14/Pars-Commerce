import "server-only";

import { BUSINESS_TYPES } from "@/constants/businessTypes";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { addDays, shortDate, weekdayOf } from "@/features/ventas/helpers/commercialCalendar";
import { OUTSIDE_SYSTEM, outsidePrompt, parseOutsideItems } from "@/features/ventas/helpers/outsidePrompt";
import { acceptNarrative, allowedNumbers, NARRATIVE_SYSTEM, narrativePrompt } from "@/features/ventas/helpers/reportNarrative";
import { buildSalesNumbers, stockOutDates } from "@/features/ventas/helpers/salesNumbers";
import { buildGuide, dailyMinimum, diagnose, fallbackNarrative, proposeTask, reviewTask } from "@/features/ventas/helpers/weekDiagnosis";
import { buildZoneSnapshot, tenantLocation } from "@/features/zona/services/zoneSnapshotService";
import { generateGroundedText, generateText, GeminiError } from "@/lib/ai/gemini";
import { recordAiUsage, withinAiBudget } from "@/lib/ai/usage";
import { getMexicoDateBounds, toMexicoDateStr } from "@/lib/dateBounds";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemRow, PaidOrderRow, StockMovementRow } from "@/features/ventas/helpers/salesNumbers";
import type {
  ExpensesInput,
  OutsideContext,
  ReportNarrative,
  ReportSource,
  ReportTask,
  WeekReportPayload,
  WeekReportRow,
  WeekReportView,
} from "@/features/ventas/interfaces/weekReport";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const MAX_SOURCES = 5;
const CHUNK = 200;
const REFRESHES_PER_WEEK = 2;
const HISTORY_WEEKS = 8;
/** A build older than this is considered dead (matches week_report_claim). */
const STUCK_MS = 10 * 60_000;

export function mexicoToday(now = new Date()): string {
  return toMexicoDateStr(now.toISOString());
}

/** Monday of the week that holds `date`. */
export function weekStartOf(date: string): string {
  return addDays(date, -((weekdayOf(date) + 6) % 7));
}

function mexicoHour(iso: string): number {
  return Number(new Date(iso).toLocaleString("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23" })) % 24;
}

interface TenantContext {
  slug: string;
  giro: string;
  giroLabel: string;
  place: string | null;
}

/** Giro and where the business is, for the report and the searches. The street never leaves the server. */
async function tenantContext(admin: SupabaseClient, tenantId: string): Promise<TenantContext | null> {
  const [{ data: tenant }, { data: acquisition }, { data: pickup }] = await Promise.all([
    admin.from("tenants").select("slug, business_type").eq("id", tenantId).maybeSingle(),
    admin.from("tenant_acquisitions").select("lead_id").eq("tenant_id", tenantId).maybeSingle(),
    admin.from("tenant_pickup_points").select("address_text").eq("tenant_id", tenantId).eq("is_active", true).order("is_primary", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!tenant) return null;
  const giro = (tenant.business_type as string | null) ?? "";
  const giroLabel = BUSINESS_TYPES.find((entry) => entry.value === giro)?.label ?? (giro ? giro.replace(/[_-]/g, " ") : "Negocio");
  let place: string | null = null;
  if (acquisition?.lead_id) {
    const { data: lead } = await admin.from("growth_leads").select("municipio").eq("id", acquisition.lead_id).maybeSingle();
    if (lead?.municipio) place = `${zoneByMunicipio(lead.municipio as string)?.label ?? lead.municipio}, Estado de México`;
  }
  const address = (pickup?.address_text as string | null) ?? "";
  if (!place && address.includes(",")) place = address.split(",").slice(1).join(",").trim().slice(0, 120) || null;
  return { slug: tenant.slug as string, giro, giroLabel, place };
}

async function inChunks<T>(ids: string[], load: (chunk: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let index = 0; index < ids.length; index += CHUNK) out.push(...(await load(ids.slice(index, index + CHUNK))));
  return out;
}

/** Orders, items, prices, stock-outs and unpaid orders for the 14 days that end on `end`. */
async function loadSales(admin: SupabaseClient, tenantId: string, end: string) {
  const from = addDays(end, -13), weekFrom = addDays(end, -6);
  const range = { start: getMexicoDateBounds(from).startUTC, end: getMexicoDateBounds(end).endUTC };
  const [paid, unpaid, products] = await Promise.all([
    admin.from("orders").select("id, total, paid_at, created_at").eq("tenant_id", tenantId).eq("status", "paid").gte("paid_at", range.start).lte("paid_at", range.end).limit(10000),
    admin.from("orders").select("total").eq("tenant_id", tenantId).eq("status", "pending_payment").gte("created_at", getMexicoDateBounds(weekFrom).startUTC).lte("created_at", range.end).limit(2000),
    admin.from("products").select("id, name, price, track_stock").eq("tenant_id", tenantId).is("deleted_at", null).limit(5000),
  ]);
  if (paid.error) throw new Error(paid.error.message);

  const orders: PaidOrderRow[] = (paid.data ?? []).map((row) => {
    const at = (row.paid_at as string | null) ?? (row.created_at as string);
    return { id: row.id as string, total: Number(row.total ?? 0), date: toMexicoDateStr(at), hour: mexicoHour(at) };
  });
  const items = await inChunks<ItemRow>(orders.map((order) => order.id), async (chunk) => {
    const { data } = await admin.from("order_items").select("order_id, product_id, quantity, line_kind").in("order_id", chunk);
    return (data ?? []).filter((row) => row.line_kind !== "plan_component").map((row) => ({ orderId: row.order_id as string, productId: row.product_id as string, quantity: Number(row.quantity ?? 0) }));
  });

  const productNames: Record<string, string> = {};
  const productPrices: Record<string, number> = {};
  const tracked: string[] = [];
  for (const row of products.data ?? []) {
    productNames[row.id as string] = row.name as string;
    productPrices[row.id as string] = Number(row.price ?? 0);
    if (row.track_stock) tracked.push(row.id as string);
  }

  const current: Record<string, number> = {};
  const movements = await inChunks<StockMovementRow>(tracked, async (chunk) => {
    const [stock, moves] = await Promise.all([
      admin.from("product_inventory").select("product_id, quantity").in("product_id", chunk),
      admin.from("inventory_movements").select("product_id, quantity, created_at").in("product_id", chunk).gte("created_at", getMexicoDateBounds(weekFrom).startUTC),
    ]);
    for (const row of stock.data ?? []) current[row.product_id as string] = Number(row.quantity ?? 0);
    return (moves.data ?? []).map((row) => ({ productId: row.product_id as string, delta: Number(row.quantity ?? 0), date: toMexicoDateStr(row.created_at as string), at: row.created_at as string }));
  });

  return {
    orders,
    items,
    productNames,
    productPrices,
    zeroStock: stockOutDates(current, movements, weekFrom, end),
    unpaid: { count: (unpaid.data ?? []).length, total: (unpaid.data ?? []).reduce((sum, row) => sum + Number(row.total ?? 0), 0) },
  };
}

async function loadExpenses(admin: SupabaseClient, tenantId: string): Promise<ExpensesInput | null> {
  const { data } = await admin.from("tenant_expenses").select("monthly_fixed, cost_ratio, open_days").eq("tenant_id", tenantId).maybeSingle();
  return data ? { monthlyFixed: Number(data.monthly_fixed), costRatio: Number(data.cost_ratio), openDays: Number(data.open_days) } : null;
}

/**
 * «Lo que pasa afuera»: one grounded search per giro, place and day, shared by every business that matches.
 * Never throws: a failure is a message, the rest of the report still shows.
 */
export async function tenantOutsideContext(admin: SupabaseClient, tenantId: string, today = mexicoToday()): Promise<ServiceResult<OutsideContext>> {
  const context = await tenantContext(admin, tenantId);
  if (!context) return { ok: false, error: { code: "not_found", message: "Negocio no encontrado." } };
  const where = context.place ?? "México";
  const weekStart = weekStartOf(today);
  const cacheKey = `${context.giroLabel.toLowerCase()}|${where.toLowerCase()}|${today}`;
  const { data: cached } = await admin.from("ai_outside_context").select("payload").eq("cache_key", cacheKey).maybeSingle();
  if (cached?.payload) return { ok: true, data: cached.payload as OutsideContext };
  if (!(await withinAiBudget(admin))) return { ok: false, error: { code: "internal", message: "La búsqueda de afuera vuelve mañana." } };

  try {
    const { text, sources } = await generateGroundedText(OUTSIDE_SYSTEM, outsidePrompt({ giroLabel: context.giroLabel, place: where, from: addDays(today, -6), to: today }), {
      thinkingLevel: "minimal",
      onUsage: (usage) => void recordAiUsage(admin, { tenantId, operation: "week_report.outside", provider: "gemini_search", inputTokens: usage.inputTokens, outputTokens: usage.outputTokens }),
    });
    const items = parseOutsideItems(text);
    if (!items.length) return { ok: false, error: { code: "internal", message: "La IA no encontró nada claro esta semana." } };
    const payload: OutsideContext = { items, sources: sources.slice(0, MAX_SOURCES), weekStart };
    await admin.from("ai_outside_context").upsert({ cache_key: cacheKey, giro: context.giroLabel, place: where, week_start: weekStart, payload }, { onConflict: "cache_key" });
    return { ok: true, data: payload };
  } catch (error) {
    console.error("[ventas] outside context failed:", error);
    const message = error instanceof GeminiError ? error.message : "No pudimos consultar qué pasa afuera.";
    return { ok: false, error: { code: "internal", message } };
  }
}

async function narrative(admin: SupabaseClient, tenantId: string, facts: Parameters<typeof narrativePrompt>[0], fallback: ReportNarrative): Promise<ReportNarrative> {
  if (!facts.sales.orders && !facts.sales.previousOrders) return fallback;
  if (!(await withinAiBudget(admin))) return fallback;
  try {
    const text = await generateText(NARRATIVE_SYSTEM, narrativePrompt(facts), {
      thinkingLevel: "minimal",
      maxOutputTokens: 300,
      onUsage: (usage) => void recordAiUsage(admin, { tenantId, operation: "week_report.narrative", provider: "gemini", inputTokens: usage.inputTokens, outputTokens: usage.outputTokens }),
    });
    const accepted = acceptNarrative(text, allowedNumbers(facts));
    return accepted ? { ...accepted, source: "ia" } : fallback;
  } catch (error) {
    console.error("[ventas] narrative failed:", error);
    return fallback;
  }
}

async function readyReport(admin: SupabaseClient, tenantId: string, filter: { weekStart?: string; run?: number; kind?: "complete" }): Promise<WeekReportRow | null> {
  let query = admin.from("tenant_week_reports").select("id, week_start, run, kind, created_at, task_done_at, payload").eq("tenant_id", tenantId).eq("status", "ready");
  if (filter.weekStart) query = query.eq("week_start", filter.weekStart);
  if (filter.run != null) query = query.eq("run", filter.run);
  if (filter.kind) query = query.eq("kind", filter.kind);
  const { data } = await query.order("week_start", { ascending: false }).order("run", { ascending: false }).limit(1).maybeSingle();
  return data ? { id: data.id, weekStart: data.week_start, run: data.run, kind: data.kind, createdAt: data.created_at, taskDoneAt: data.task_done_at, payload: data.payload as WeekReportPayload } : null;
}

function reportSources(payload: Pick<WeekReportPayload, "zone" | "outside" | "period">, generatedAt: string): ReportSource[] {
  const day = shortDate(toMexicoDateStr(generatedAt));
  const sources: ReportSource[] = [{ label: "Sus ventas en Tlaco", detail: `del ${shortDate(payload.period.from)} al ${shortDate(payload.period.to)}` }];
  if (payload.zone?.summary) sources.push({ label: "INEGI: DENUE 11/2026 y Censo 2020", detail: "negocios y gente alrededor" });
  if (payload.zone?.benchmark) sources.push({ label: "INEGI: Censos Económicos 2024", detail: `ingresos de ${payload.zone.benchmark.year} en ${payload.zone.benchmark.municipio}` });
  if (payload.zone?.mapsCompared || payload.zone?.newPlaces.length) sources.push({ label: "Google Maps", detail: `consultado el ${day}` });
  if (payload.zone?.opinions) sources.push({ label: "Opiniones de Google Maps", detail: `leídas por la IA el ${day}` });
  if (payload.outside) sources.push({ label: "Búsqueda en Google", detail: `del ${day}` });
  return sources;
}

/** Builds one report. `auto` is Monday's: last week closed. A refresh counts up to today. */
async function buildPayload(admin: SupabaseClient, tenantId: string, kind: "complete" | "numbers", auto: boolean, today: string): Promise<WeekReportPayload> {
  const context = await tenantContext(admin, tenantId);
  if (!context) throw new Error("Negocio no encontrado");
  const end = auto ? addDays(today, -1) : today;
  const generatedAt = new Date().toISOString();
  const loaded = await loadSales(admin, tenantId, end);
  const sales = buildSalesNumbers({ ...loaded, end, openDay: auto ? null : today, context: { giroLabel: context.giroLabel, place: context.place } });
  const expenses = await loadExpenses(admin, tenantId);
  const minimum = expenses ? dailyMinimum(expenses, sales) : null;
  const period = { from: addDays(end, -6), to: end };
  const previousMonday = await readyReport(admin, tenantId, { weekStart: addDays(weekStartOf(today), -7), run: 0 });
  const review = reviewTask(previousMonday?.payload.task ?? null, sales);

  if (kind === "numbers") {
    const base = await readyReport(admin, tenantId, { weekStart: weekStartOf(today), kind: "complete" }) ?? await readyReport(admin, tenantId, { kind: "complete" });
    const reused = base?.payload ?? null;
    const causes = reused?.causes ?? [];
    const task = reused?.task ?? null;
    const zone = reused?.zone ?? null;
    const outside = reused?.outside ?? null;
    return {
      version: 1, kind, period, generatedAt, sales, minimum, zone, outside, causes, task, review: reused?.review ?? review,
      narrative: fallbackNarrative(sales, causes, zone),
      guide: buildGuide({ sales, causes, task, zone, outside }),
      sources: reportSources({ zone, outside, period }, generatedAt),
      failures: [],
      reusedFrom: base?.createdAt ?? null,
    };
  }

  const failures: string[] = [];
  const point = await tenantLocation(admin, tenantId);
  const [zoneBuild, outsideResult] = await Promise.all([
    point ? buildZoneSnapshot(admin, { tenantId, giro: context.giro, giroLabel: context.giroLabel, point, weekday: weekdayOf(today) }) : Promise.resolve(null),
    tenantOutsideContext(admin, tenantId, today),
  ]);
  if (zoneBuild) failures.push(...zoneBuild.failures);
  if (!outsideResult.ok) failures.push("Búsqueda de lo que pasa afuera");
  const zone = zoneBuild?.snapshot ?? null;
  const outside = outsideResult.ok ? outsideResult.data : null;
  const causes = diagnose({ sales, zone, productPrices: loaded.productPrices });
  const task: ReportTask | null = proposeTask({ sales, tenantSlug: context.slug });
  const story = await narrative(admin, tenantId, { sales, causes, zone }, fallbackNarrative(sales, causes, zone));
  return {
    version: 1, kind, period, generatedAt, sales, minimum, zone, outside, causes, task, review,
    narrative: story,
    guide: buildGuide({ sales, causes, task, zone, outside }),
    sources: reportSources({ zone, outside, period }, generatedAt),
    failures,
    reusedFrom: null,
  };
}

const CLAIM_ERRORS: Record<string, { code: "conflict"; message: string }> = {
  WEEK_REPORT_LIMIT: { code: "conflict", message: "Ya usó sus 2 actualizaciones de esta semana. El lunes sale el nuevo." },
  WEEK_REPORT_BUSY: { code: "conflict", message: "Su reporte se está armando. Espere un momento." },
};

/** Claims a slot, builds the report and stores it; a failed build frees the slot. */
export async function runWeekReport(admin: SupabaseClient, tenantId: string, options: { auto: boolean; actorId?: string | null; today?: string }): Promise<ServiceResult<{ id: string } | null>> {
  const today = options.today ?? mexicoToday();
  const { data, error } = await admin.rpc("week_report_claim", { p_tenant_id: tenantId, p_week_start: weekStartOf(today), p_auto: options.auto, p_actor_id: options.actorId ?? null });
  if (error) {
    const known = Object.entries(CLAIM_ERRORS).find(([code]) => error.message.includes(code));
    return { ok: false, error: known ? known[1] : { code: "internal", message: "No pudimos preparar su reporte." } };
  }
  const claim = (Array.isArray(data) ? data[0] : data) as { id: string; kind: "complete" | "numbers" } | undefined;
  if (!claim) return { ok: true, data: null };
  try {
    const payload = await buildPayload(admin, tenantId, claim.kind, options.auto, today);
    await admin.from("tenant_week_reports").update({ status: "ready", payload, ready_at: new Date().toISOString() }).eq("id", claim.id);
    return { ok: true, data: { id: claim.id } };
  } catch (buildError) {
    console.error("[ventas] week report failed:", buildError);
    await admin.from("tenant_week_reports").update({ status: "failed" }).eq("id", claim.id);
    return { ok: false, error: { code: "internal", message: "No pudimos armar su reporte. No se gastó su actualización." } };
  }
}

/**
 * A business that never had a report gets its first one when it opens Ventas, whatever the day:
 * built like Monday's (last week closed) and without spending a refresh.
 */
export async function ensureFirstReport(admin: SupabaseClient, tenantId: string): Promise<void> {
  const { count } = await admin.from("tenant_week_reports").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
  if (count === 0) await runWeekReport(admin, tenantId, { auto: true });
}

/** What the Ventas screen needs: the newest report, what is left this week and older Mondays. */
export async function weekReportView(admin: SupabaseClient, tenantId: string, today = mexicoToday()): Promise<ServiceResult<WeekReportView>> {
  const weekStart = weekStartOf(today);
  const [latest, week, history, point, expenses] = await Promise.all([
    readyReport(admin, tenantId, {}),
    admin.from("tenant_week_reports").select("run, kind, status, created_at").eq("tenant_id", tenantId).eq("week_start", weekStart),
    admin.from("tenant_week_reports").select("id, week_start, payload->period, payload->sales->total").eq("tenant_id", tenantId).eq("status", "ready").eq("run", 0).order("week_start", { ascending: false }).limit(HISTORY_WEEKS),
    tenantLocation(admin, tenantId),
    loadExpenses(admin, tenantId),
  ]);
  if (week.error) return { ok: false, error: { code: "internal", message: week.error.message } };
  const rows = week.data ?? [];
  const now = Date.now();
  const live = (row: { status: string; created_at: string }) => row.status === "ready" || (row.status === "building" && now - new Date(row.created_at).getTime() < STUCK_MS);
  const usedRefreshes = rows.filter((row) => row.run > 0 && live(row)).length;
  return {
    ok: true,
    data: {
      report: latest,
      refreshesLeft: Math.max(0, REFRESHES_PER_WEEK - usedRefreshes),
      nextIsComplete: !rows.some((row) => row.run === 1 && live(row)),
      building: rows.some((row) => row.status === "building" && now - new Date(row.created_at).getTime() < STUCK_MS),
      history: (history.data ?? []).map((row) => ({ id: row.id as string, weekStart: row.week_start as string, period: row.period as { from: string; to: string }, total: Number(row.total ?? 0) })),
      located: Boolean(point),
      hasExpenses: Boolean(expenses),
    },
  };
}

export async function weekReportById(admin: SupabaseClient, tenantId: string, reportId: string): Promise<ServiceResult<WeekReportRow>> {
  const { data } = await admin.from("tenant_week_reports").select("id, week_start, run, kind, created_at, task_done_at, payload").eq("tenant_id", tenantId).eq("id", reportId).eq("status", "ready").maybeSingle();
  if (!data) return { ok: false, error: { code: "not_found", message: "Ese reporte ya no existe." } };
  return { ok: true, data: { id: data.id, weekStart: data.week_start, run: data.run, kind: data.kind, createdAt: data.created_at, taskDoneAt: data.task_done_at, payload: data.payload as WeekReportPayload } };
}

export async function markTaskDone(admin: SupabaseClient, tenantId: string, reportId: string, done: boolean): Promise<ServiceResult<{ taskDoneAt: string | null }>> {
  const taskDoneAt = done ? new Date().toISOString() : null;
  const { data, error } = await admin.from("tenant_week_reports").update({ task_done_at: taskDoneAt }).eq("tenant_id", tenantId).eq("id", reportId).select("id").maybeSingle();
  if (error) return { ok: false, error: { code: "internal", message: error.message } };
  if (!data) return { ok: false, error: { code: "not_found", message: "Ese reporte ya no existe." } };
  return { ok: true, data: { taskDoneAt } };
}

/** Monday tick: builds the reports still missing this week, a few per call, until the time budget runs out. */
export async function runMondayBatch(admin: SupabaseClient, options: { budgetMs: number; today?: string }): Promise<{ built: number; failed: number; pending: number }> {
  const today = options.today ?? mexicoToday();
  const weekStart = weekStartOf(today);
  const started = Date.now();
  const [{ data: tenants }, { data: done }] = await Promise.all([
    admin.from("tenants").select("id").eq("is_demo", false).limit(20000),
    admin.from("tenant_week_reports").select("tenant_id").eq("week_start", weekStart).eq("run", 0).eq("status", "ready").limit(20000),
  ]);
  const finished = new Set((done ?? []).map((row) => row.tenant_id as string));
  const queue = (tenants ?? []).map((row) => row.id as string).filter((id) => !finished.has(id));
  let built = 0, failed = 0;
  for (const tenantId of queue) {
    if (Date.now() - started > options.budgetMs) break;
    const result = await runWeekReport(admin, tenantId, { auto: true, today });
    if (result.ok) built++;
    else failed++;
  }
  return { built, failed, pending: queue.length - built - failed };
}
