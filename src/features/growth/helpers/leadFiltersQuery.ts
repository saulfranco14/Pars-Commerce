import type { FollowUpList, LeadContactFilter, LeadFilters, LeadStageFilter, LeadView, NextChannel } from "@/features/growth/interfaces/lead";

const STAGES: LeadStageFilter[] = ["activos", "hoy", "todos", "en_lote", "volantes", "nuevo", "contactado", "conversando", "caliente", "cita", "registrado", "sin_respuesta", "descartado", "sin_contacto"];
const CHANNELS: NextChannel[] = ["whatsapp", "visita", "correo", "ninguno"];
const CONTACTS: LeadContactFilter[] = ["whatsapp", "correo", "ambos", "sin"];
const DEFAULT_STAGE: LeadStageFilter = "nuevo";
const VIEWS: LeadView[] = ["seguimiento", "activacion", "contactar", "mapa"];
const DEFAULT_VIEW: LeadView = "seguimiento";
const LISTS: FollowUpList[] = ["hoy", "todos", "contactado", "caliente", "conversando", "cita", "registrado"];
const DEFAULT_LIST: FollowUpList = "hoy";
// "me", "none" (nobody has it yet) or a member's user id.
const OWNER = /^(me|none|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

function pick<T extends string>(allowed: readonly T[], value: string | null): T | undefined {
  return allowed.find((item) => item === value);
}

/** Filters live in the URL so the list survives opening a prospect, a reload or the back button. */
export function parseLeadFilters(params: Pick<URLSearchParams, "get">): LeadFilters {
  const page = Number(params.get("page"));
  return {
    vista: pick(VIEWS, params.get("vista")) ?? DEFAULT_VIEW,
    lista: pick(LISTS, params.get("lista")) ?? DEFAULT_LIST,
    stage: pick(STAGES, params.get("stage")) ?? DEFAULT_STAGE,
    municipio: params.get("municipio")?.slice(0, 80) || undefined,
    giro: params.get("giro")?.slice(0, 40) || undefined,
    channel: pick(CHANNELS, params.get("channel")),
    contact: pick(CONTACTS, params.get("contact")),
    q: params.get("q")?.slice(0, 60) || undefined,
    owner: OWNER.test(params.get("owner") ?? "") ? (params.get("owner") as string) : undefined,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** Only non-default values, so the plain list keeps a clean URL. */
export function leadFiltersQuery(filters: LeadFilters): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === "" || (key === "stage" && value === DEFAULT_STAGE) || (key === "vista" && value === DEFAULT_VIEW) || (key === "lista" && value === DEFAULT_LIST) || (key === "page" && value === 1)) continue;
    query.set(key, String(value));
  }
  return query.toString();
}
