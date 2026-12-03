import { cache } from "react";

import { giroCopy } from "@/features/growth/constants/giroCopy";
import { TEST_WORKSPACE_ID, TLACO_WORKSPACE_ID } from "@/features/growth/constants/workspace";
import { buildWaLink } from "@/features/growth/helpers/buildWaLink";
import { leadCatalog } from "@/features/growth/helpers/claimLink";
import { senderFromSignature } from "@/features/growth/helpers/paraSender";
import { buildParaStore, sanitizeStorePrefs } from "@/features/growth/helpers/paraStore";
import { adBusinessName } from "@/features/growth/helpers/prospectAds";
import { growthDb } from "@/features/growth/services/growthDb";
import { findLinkLead } from "@/features/growth/services/leadLinkService";
import { memberContact } from "@/features/growth/services/memberService";
import { AD_LEAD_COLUMNS, adSourceFor, zoneCountsFor } from "@/features/growth/services/prospectAdsService";
import { getSettings } from "@/features/growth/services/settingsService";
import { createAdminClient } from "@/lib/supabase/admin";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthSettings } from "@/features/growth/interfaces/settings";
import type { ParaOfferData } from "@/features/growth/interfaces/para";
import type { ParaProspectData } from "@/features/growth/interfaces/paraAds";
import type { AdLead } from "@/features/growth/services/prospectAdsService";

const PARA_ITEMS_LIMIT = 8;

type PageLead = AdLead & { catalog_template_key: string | null };

async function loadSettings(db: GrowthDb): Promise<GrowthSettings | null> {
  try {
    return await getSettings(db);
  } catch {
    return null;
  }
}

/** A business's offer page: its title and text from Motor, its public products and WhatsApp to whoever wrote. */
async function loadOfferPage(db: GrowthDb, lead: { business_name: string; workspace_id: string; owner_user_id: string | null }, workspace: { name: string; tenant_id: string }): Promise<ParaOfferData> {
  const [{ data: tenant }, { data: settings }, { data: products }, owner] = await Promise.all([
    db.from("tenants").select("name, logo_url, whatsapp_phone").eq("id", workspace.tenant_id).maybeSingle(),
    db.from("growth_settings").select("signature, offer_title, offer_text, cta_label").eq("workspace_id", lead.workspace_id).maybeSingle(),
    db.from("products").select("id, name, price, image_url, type").eq("tenant_id", workspace.tenant_id).eq("is_public", true).is("deleted_at", null).order("created_at", { ascending: false }).limit(PARA_ITEMS_LIMIT),
    lead.owner_user_id ? memberContact(db, lead.workspace_id, lead.owner_user_id) : Promise.resolve(null),
  ]);
  const name = (tenant?.name as string | undefined) ?? workspace.name;
  const sender = senderFromSignature(owner?.signature ?? owner?.displayName ?? (settings?.signature as string | undefined));
  const phone = (owner?.whatsappE164 ?? (tenant?.whatsapp_phone as string | null) ?? "").replace(/\D/g, "");
  const ctaLabel = (settings?.cta_label as string | null) || "Me interesa";
  return {
    kind: "offer",
    businessName: lead.business_name,
    workspaceName: name,
    logoUrl: (tenant?.logo_url as string | null) ?? null,
    title: (settings?.offer_title as string | null) || `${name} tiene una propuesta para usted`,
    text: (settings?.offer_text as string | null) ?? null,
    ctaLabel,
    sender,
    items: ((products ?? []) as Array<{ id: string; name: string; price: number; image_url: string | null; type: string }>).map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      imageUrl: item.image_url,
      category: null,
      type: item.type === "service" ? "service" : "product",
    })),
    helpUrl: phone.length >= 10 ? buildWaLink(`+52${phone.slice(-10)}`, `Hola${sender ? ` ${sender.firstName}` : ""}, vi la propuesta de ${name} para ${lead.business_name}. ${ctaLabel}.`) : null,
  };
}

/** Tlaco's own prospects: what its four pages (ads, store, visit, save) share. */
async function loadProspectPage(db: GrowthDb, lead: PageLead): Promise<ParaProspectData> {
  const test = lead.workspace_id === TEST_WORKSPACE_ID;
  const [source, zone, settings, owner] = await Promise.all([
    adSourceFor(db, lead),
    // A test business counts the real prospects around it, so its zone reads like a real one.
    zoneCountsFor(db, test ? { ...lead, workspace_id: TLACO_WORKSPACE_ID } : lead),
    loadSettings(db),
    lead.owner_user_id ? memberContact(db, lead.workspace_id, lead.owner_user_id) : Promise.resolve(null),
  ]);
  const catalog = leadCatalog(lead);
  const displayName = adBusinessName(lead.business_name, lead.giro);
  // The person who works this prospect signs the page and answers its WhatsApp.
  const sender = senderFromSignature(owner?.signature ?? owner?.displayName ?? settings?.signature);
  const helpNumber = (owner?.whatsappE164 ?? process.env.GROWTH_WHATSAPP_NUMBER)?.replace(/\D/g, "");
  const helpText = `Hola${sender ? ` ${sender.firstName}` : ""}, vi lo que le armaron a ${displayName ?? "mi negocio"} y tengo una duda.`;
  return {
    kind: "ads",
    source,
    displayName,
    giroLabel: giroCopy(lead.giro).label,
    zone: zone ? { within500: zone.within500, plural: giroCopy(lead.giro).plural } : null,
    sender,
    helpUrl: helpNumber ? buildWaLink(`+${helpNumber}`, helpText) : null,
    store: buildParaStore(source, lead, sanitizeStorePrefs(lead.store_prefs)),
    visits: Boolean(settings?.visit_municipios.includes(lead.municipio)),
    registered: lead.stage === "registrado",
    prefill: {
      businessName: displayName ?? "",
      phone: lead.phone_e164?.slice(3) ?? "",
      businessType: catalog?.businessType ?? lead.giro,
      catalogKey: catalog?.key ?? null,
    },
  };
}

export async function loadParaPage(db: GrowthDb, token: string): Promise<ParaProspectData | ParaOfferData | null> {
  const link = await findLinkLead(db, token, "para");
  if (!link) return null;
  const { data: lead } = await db.from("growth_leads").select(`${AD_LEAD_COLUMNS}, catalog_template_key`).eq("id", link.leadId).maybeSingle();
  if (!lead) return null;
  const { data: workspace } = await db.from("growth_workspaces").select("name, tenant_id").eq("id", lead.workspace_id).maybeSingle();
  if (workspace?.tenant_id) return loadOfferPage(db, lead, workspace);
  return loadProspectPage(db, lead as PageLead);
}

/** One load per request, shared by the page and its link-preview metadata. */
export const getParaPage = cache((token: string) => loadParaPage(growthDb(createAdminClient()), token));

/** The store, visit and save pages only exist for Tlaco's prospects. */
export async function getProspectPage(token: string): Promise<ParaProspectData | null> {
  const data = await getParaPage(token);
  return data?.kind === "ads" ? data : null;
}
