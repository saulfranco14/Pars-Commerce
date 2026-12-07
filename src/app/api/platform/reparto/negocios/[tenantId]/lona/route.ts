import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb } from "@/features/domicilio/services/deliveryDb";
import { buildBusinessBanner } from "@/features/domicilio/services/bannerService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

export const runtime = "nodejs";

/** The 2 × 1 m banner with the business's QR, ready to send to print. */
export async function GET(_request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { tenantId } = await params;
  const result = await buildBusinessBanner(deliveryDb(createAdminClient()), tenantId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return new Response(Buffer.from(result.data.pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${result.data.fileName}"`, "Cache-Control": "no-store" },
  });
}
