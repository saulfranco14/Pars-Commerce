import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/requirePermission";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { ensureFirstReport, runWeekReport, weekReportView } from "@/features/ventas/services/weekReportService";

export const maxDuration = 60;

type Context = { params: Promise<{ tenantId: string }> };

async function authorize(tenantId: string) {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!(await requirePermission(user.id, tenantId, "money.read"))) return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: user.id };
}

/** The newest Monday report or refresh, the refreshes left this week and older Mondays; the first one is built on the spot. */
export async function GET(_request: Request, { params }: Context) {
  const { tenantId } = await params;
  const auth = await authorize(tenantId);
  if (auth.response) return auth.response;
  const admin = createAdminClient();
  await ensureFirstReport(admin, tenantId);
  const result = await weekReportView(admin, tenantId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}

/** «Actualizar»: one of the two refreshes of the week; the first one brings a new «por qué». */
export async function POST(_request: Request, { params }: Context) {
  const { tenantId } = await params;
  const auth = await authorize(tenantId);
  if (auth.response) return auth.response;
  const admin = createAdminClient();
  const run = await runWeekReport(admin, tenantId, { auto: false, actorId: auth.userId });
  if (!run.ok) return serviceErrorToResponse(run.error);
  const view = await weekReportView(admin, tenantId);
  if (!view.ok) return serviceErrorToResponse(view.error);
  return NextResponse.json(view.data);
}
