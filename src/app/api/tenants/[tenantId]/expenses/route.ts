import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/requirePermission";
import { readJson } from "@/lib/readJson";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { getExpenses, saveExpenses } from "@/features/ventas/services/expensesService";

type Context = { params: Promise<{ tenantId: string }> };

async function currentUser() {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  return user;
}

/** Monthly costs for the daily minimum of the Monday report. */
export async function GET(_request: Request, { params }: Context) {
  const { tenantId } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await requirePermission(user.id, tenantId, "money.read"))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await getExpenses(createAdminClient(), tenantId);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json({ expenses: result.data });
}

export async function PUT(request: Request, { params }: Context) {
  const { tenantId } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await requirePermission(user.id, tenantId, "settings.write"))) return NextResponse.json({ error: "Solo quien administra el negocio puede cambiar sus gastos." }, { status: 403 });
  const body = await readJson(request);
  if (!body) return NextResponse.json({ error: "Datos no válidos" }, { status: 400 });
  const result = await saveExpenses(createAdminClient(), tenantId, user.id, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
