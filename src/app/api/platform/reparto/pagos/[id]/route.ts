import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { actOnPayment } from "@/features/domicilio/services/paymentService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { PaymentAction } from "@/features/domicilio/interfaces/payments";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as PaymentAction | null;
  if (body?.action !== "revisar" && body?.action !== "devuelto") return NextResponse.json({ error: "Elige qué hacer." }, { status: 400 });
  const result = await actOnPayment(createAdminClient(), gate.user.id, id, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
