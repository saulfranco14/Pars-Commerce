import { STARTER_CATALOGS } from "@/features/catalog/catalogDefinitions";
import { STORE_COLOR_VALUES, giroStore, storeColorsFor } from "@/features/growth/constants/paraStore";
import { giroAdCopy } from "@/features/growth/constants/prospectAds";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { adBusinessName } from "@/features/growth/helpers/prospectAds";
import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { giroCopy } from "@/features/growth/constants/giroCopy";

import type { LeadAdsSource } from "@/features/growth/interfaces/prospectAds";
import type { ParaStoreData, StoreItem, StoreOrder, StorePrefs } from "@/features/growth/interfaces/paraStore";

/** The column is written from a public page, so only known values survive. */
export function sanitizeStorePrefs(raw: unknown): StorePrefs {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    ...(typeof source.color === "string" && STORE_COLOR_VALUES.has(source.color) ? { color: source.color } : {}),
    ...(source.photos === false ? { photos: false } : {}),
  };
}

/** The street as people write it; null when DENUE only has filler («Calle Ninguno 8»). */
export function storeStreet(address: string | null): string | null {
  return address && !/\bning[uú]n[oa]?\b|\bsin\s+(nombre|n[uú]mero)\b/i.test(address) ? formatBusinessName(address) : null;
}

/** «Av. Amanecer Ranchero, Benito Juárez»: street and colonia. */
export function storePlace(lead: { address: string | null; colonia: string | null; municipio: string }): string {
  const street = storeStreet(lead.address);
  const zone = zoneByMunicipio(lead.municipio)?.label ?? lead.municipio;
  return [street, lead.colonia ? formatBusinessName(lead.colonia) : null, street && lead.colonia ? null : zone].filter(Boolean).join(", ");
}

function catalogItems(giro: string): Map<string, StoreItem> {
  const catalog = STARTER_CATALOGS.find((entry) => entry.key === giro);
  return new Map([...(catalog?.products ?? []), ...(catalog?.services ?? [])].map((item) => [item.name, { name: item.name, price: item.price }]));
}

export function buildParaStore(
  source: LeadAdsSource,
  lead: { address: string | null; colonia: string | null; municipio: string },
  prefs: StorePrefs,
): ParaStoreData {
  const spec = giroStore(source.giro);
  const example = giroAdCopy(source.giro).product;
  const edit = source.edits.prod ?? {};
  const photos = prefs.photos !== false;
  const heroUrl = photos ? source.backgrounds.giro ?? null : null;
  const photoUrl = photos ? source.backgrounds.producto ?? null : null;
  const catalog = catalogItems(source.giro);
  return {
    name: adBusinessName(source.businessName, source.giro) ?? `${giroCopy(source.giro).label} de usted`,
    place: storePlace(lead),
    color: prefs.color ?? spec.color,
    colors: storeColorsFor(source.giro),
    heroUrl,
    photoUrl,
    star: { name: edit.text ?? example.name, price: Number(edit.price ?? example.price) },
    starIsExample: !edit.text,
    // A business no giro fits gets only what it writes itself.
    items: photos ? spec.items.flatMap((name) => catalog.get(name) ?? []) : [],
    services: Boolean(spec.services),
    note: spec.note ?? null,
  };
}

export function orderFrom(items: StoreItem[], quantities: number[]): StoreOrder {
  const lines = items.flatMap((item, index) => (quantities[index] > 0 ? [{ name: item.name, quantity: quantities[index], total: item.price * quantities[index] }] : []));
  return { lines, total: lines.reduce((sum, line) => sum + line.total, 0) };
}
