import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { reply } from "@/features/domicilio/services/deliveryRoutes";
import { getDispatchBoard } from "@/features/domicilio/services/dispatchService";

export async function GET() {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  return reply(await getDispatchBoard(createAdminClient()));
}
