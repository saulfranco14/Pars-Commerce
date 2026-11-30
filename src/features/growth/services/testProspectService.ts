import {
  TEST_PROSPECT_PLACE,
  TEST_WORKSPACE_ID,
  TLACO_WORKSPACE_ID,
} from "@/features/growth/constants/workspace";
import { GIRO_COPY } from "@/features/growth/constants/giroCopy";
import { testProspectName } from "@/features/growth/helpers/testProspect";
import {
  createLeadLink,
  leadLinkUrl,
} from "@/features/growth/services/leadLinkService";

import type { GrowthDb } from "@/features/growth/services/growthDb";
import type { GrowthActor } from "@/features/growth/interfaces/member";
import type { TestProspect } from "@/features/growth/interfaces/testProspect";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

/**
 * Opens a clean «Para ti» page for a made-up business of the chosen giro. The previous one of that giro is
 * deleted first (events and links go with it), so every test starts from zero.
 */
export async function openTestProspect(
  db: GrowthDb,
  actor: GrowthActor,
  giro: unknown,
): Promise<ServiceResult<TestProspect>> {
  if (actor.workspaceId !== TLACO_WORKSPACE_ID) {
    return {
      ok: false,
      error: {
        code: "forbidden",
        message: "La prueba de prospecto es del motor de Tlaco.",
      },
    };
  }
  if (typeof giro !== "string" || !GIRO_COPY[giro]) {
    return {
      ok: false,
      error: { code: "validation", message: "Elige un giro de la lista." },
    };
  }
  const { error: workspaceError } = await db
    .from("growth_workspaces")
    .upsert(
      { id: TEST_WORKSPACE_ID, slug: "pruebas", name: "Pruebas" },
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (workspaceError)
    return {
      ok: false,
      error: { code: "internal", message: workspaceError.message },
    };

  const { error: deleteError } = await db
    .from("growth_leads")
    .delete()
    .eq("workspace_id", TEST_WORKSPACE_ID)
    .eq("giro", giro);
  if (deleteError)
    return {
      ok: false,
      error: { code: "internal", message: deleteError.message },
    };

  const businessName = testProspectName(giro);
  const { data: lead, error: insertError } = await db
    .from("growth_leads")
    .insert({
      workspace_id: TEST_WORKSPACE_ID,
      business_name: businessName,
      giro,
      source: "prueba",
      ...TEST_PROSPECT_PLACE,
    })
    .select("id")
    .single();
  if (insertError || !lead)
    return {
      ok: false,
      error: {
        code: "internal",
        message: insertError?.message ?? "No se creó el negocio de prueba.",
      },
    };

  const token = await createLeadLink(db, {
    leadId: lead.id as string,
    purpose: "para",
    channel: "prueba",
    businessName,
  });
  return { ok: true, data: { url: leadLinkUrl(token, "para"), businessName } };
}
