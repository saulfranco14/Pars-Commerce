import { describeParaSession, sanitizeParaSession } from "@/features/growth/helpers/paraSession";

import type { ConversationItem, HistoryDay, HistoryEntry, PageVisitLine } from "@/features/growth/interfaces/conversation";

const PAGE_EVENTS = new Set(["para_viewed", "para_page", "para_left", "para_seconds", "ads_downloaded", "ads_shared", "zone_opened", "ad_edited", "store_edited", "store_order"]);
const ZONE = { timeZone: "America/Mexico_City" } as const;

function dayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", ZONE).format(new Date(iso));
}

function dayLabel(iso: string): string {
  const label = new Intl.DateTimeFormat("es-MX", { ...ZONE, weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
  return label.charAt(0).toUpperCase() + label.slice(1).replace(",", "");
}

type PageEntry = Extract<HistoryEntry, { kind: "page" }>;

function addToPage(entry: PageEntry, item: ConversationItem, pending: { downloads: number }) {
  const { event } = item;
  entry.lastAt = event.created_at;
  if (event.type === "para_viewed") entry.visits += 1;
  else if (event.type === "store_order") entry.orders += 1;
  else if (event.type === "ads_downloaded") {
    entry.downloads += 1;
    pending.downloads += 1;
  } else if (event.type === "ad_edited") entry.edits += 1;
  else if (event.type === "para_left") {
    const { seen, tapped } = describeParaSession(sanitizeParaSession(event.payload));
    const line: PageVisitLine = { at: event.created_at, seconds: typeof event.payload.seconds === "number" ? event.payload.seconds : null, seen, tapped, downloaded: pending.downloads > 0 };
    entry.seconds += line.seconds ?? 0;
    entry.lines.push(line);
    pending.downloads = 0;
  }
}

/**
 * The history by day, newest first. Visits to their page on the same day collapse into one entry
 * («7 visitas · 7 min · descargó sus anuncios 2 veces») instead of an «Abrió / Salió» pair each.
 */
export function historyDays(items: ConversationItem[]): HistoryDay[] {
  const days: HistoryDay[] = [];
  let open: PageEntry | null = null;
  let pending = { downloads: 0 };
  // A download after the last «salió» of a run still belongs to that visit.
  const close = () => {
    if (open && pending.downloads && open.lines.length) open.lines[open.lines.length - 1].downloaded = true;
    open = null;
    pending = { downloads: 0 };
  };
  for (const item of items) {
    const key = dayKey(item.event.created_at);
    let day = days[days.length - 1];
    if (!day || day.key !== key) {
      close();
      day = { key, label: dayLabel(item.event.created_at), entries: [] };
      days.push(day);
    }
    if (!PAGE_EVENTS.has(item.event.type)) {
      close();
      day.entries.push({ kind: "item", item });
      continue;
    }
    if (!open) {
      open = { kind: "page", id: item.event.id, visits: 0, seconds: 0, downloads: 0, edits: 0, orders: 0, lines: [], firstAt: item.event.created_at, lastAt: item.event.created_at };
      day.entries.push(open);
    }
    addToPage(open, item, pending);
  }
  close();
  for (const day of days) {
    for (const entry of day.entries) {
      if (entry.kind !== "page") continue;
      // One visit can go through several pages, so the pages it left do not count as visits.
      entry.visits = Math.max(entry.visits, 1);
      entry.lines.reverse();
    }
    day.entries.reverse();
  }
  return days.reverse();
}
