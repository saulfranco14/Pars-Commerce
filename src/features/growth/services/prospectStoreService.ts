import { giroStore } from "@/features/growth/constants/paraStore";
import { giroAdCopy } from "@/features/growth/constants/prospectAds";
import { sanitizeStorePrefs } from "@/features/growth/helpers/paraStore";
import { sanitizeAdEdits } from "@/features/growth/helpers/prospectAds";
import { findLinkLead } from "@/features/growth/services/leadLinkService";
import { loadAdLead } from "@/features/growth/services/prospectAdsService";
import { deriveSlug } from "@/features/onboarding/helpers/deriveSlug";

import type { GrowthDb } from "@/features/growth/services/growthDb";

/**
 * The store opens the way the owner left the sample one: their color, and their star product with their price.
 * The catalog brings the rest. Runs after the signup answered and never throws.
 */
export async function applyProspectStore(db: GrowthDb, tenantId: string, token: string | null | undefined): Promise<void> {
  try {
    const link = token ? await findLinkLead(db, token.trim(), "para") : null;
    const lead = link ? await loadAdLead(db, link.leadId) : null;
    if (!lead) return;
    const now = new Date().toISOString();
    const spec = giroStore(lead.giro);
    const prefs = sanitizeStorePrefs(lead.store_prefs);
    await db.from("tenants").update({ theme_color: prefs.color ?? spec.color, updated_at: now }).eq("id", tenantId);

    const example = giroAdCopy(lead.giro).product;
    const edit = sanitizeAdEdits(lead.ad_edits).prod ?? {};
    // Without a photo there was no example on screen: only what they wrote is theirs.
    if (prefs.photos === false && !edit.text) return;
    const name = edit.text ?? example.name;
    const price = Number(edit.price ?? example.price);
    if (!(price > 0)) return;

    const { data: item } = spec.starItem
      ? await db.from("products").select("id").eq("tenant_id", tenantId).eq("name", spec.starItem).is("deleted_at", null).limit(1).maybeSingle()
      : { data: null };
    if (item) {
      await db.from("products").update({ ...(edit.text ? { name } : {}), price, updated_at: now }).eq("id", item.id);
      return;
    }
    await db.from("products").insert({ tenant_id: tenantId, name, slug: deriveSlug(name) || "producto-estrella", price, type: spec.services ? "service" : "product", track_stock: false, is_public: true });
  } catch (error) {
    console.error("[growth] apply prospect store failed:", error);
  }
}
