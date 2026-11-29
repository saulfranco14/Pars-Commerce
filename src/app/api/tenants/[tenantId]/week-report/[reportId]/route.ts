import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/requirePermission";
import { readJson } from "@/lib/readJson";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { markTaskDone, weekReportById } from "@/features/ventas/services/weekReportService";

type Context = { params: Promise<{ tenantId: string; reportId: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function authorize(tenantId: string, reportId: string) {
  if (!UUID.test(reportId)) return NextResponse.json({ error: "Reporte no válido" }, { status: 400 });
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await requirePermission(user.id, tenantId, "money.read"))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

/** An older report, opened from «Anteriores». */
export async function GET(_request: Request, { params }: Context) {
  const { tenantId, reportId } = await params;
  const denied = await authorize(tenantId, reportId);
  if (denied) return denied;
  const result = await weekReportById(createAdminClient(), tenantId, reportId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}

/** Marks the week's task as done (or undoes it). */
export async function PATCH(request: Request, { params }: Context) {
  const { tenantId, reportId } = await params;
  const denied = await authorize(tenantId, reportId);
  if (denied) return denied;
  const body = (await readJson(request)) as { taskDone?: unknown } | null;
  if (typeof body?.taskDone !== "boolean") return NextResponse.json({ error: "Falta taskDone" }, { status: 400 });
  const result = await markTaskDone(createAdminClient(), tenantId, reportId, body.taskDone);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
