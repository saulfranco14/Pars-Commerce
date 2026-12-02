import { STARTER_CATALOGS } from "@/features/catalog/catalogDefinitions";
import { deriveSlug } from "@/features/onboarding/helpers/deriveSlug";

import type { ParaStorePreview } from "@/features/growth/interfaces/paraAds";

/** The flyer QR carries the first 8 hex of the member's id: enough to credit the scan, and it names nobody. */
export const FLYER_CODE_LENGTH = 8;
const STORE_PREVIEW_ITEMS = 4;

export function flyerCode(userId: string): string {
  return userId.replace(/-/g, "").slice(0, FLYER_CODE_LENGTH).toLowerCase();
}

export function parseFlyerCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toLowerCase();
  return /^[0-9a-f]{8}$/.test(code) ? code : null;
}

/** The first products of the giro's starter catalog, as the store will open with them after signup. */
export function storePreviewFor(catalogKey: string | null, businessName: string): ParaStorePreview | null {
  const catalog = STARTER_CATALOGS.find((entry) => entry.key === catalogKey);
  const items = (catalog?.products ?? []).slice(0, STORE_PREVIEW_ITEMS).map((item) => ({ name: item.name, price: item.price }));
  if (!items.length) return null;
  return { slug: deriveSlug(businessName) || "su-negocio", items };
}
