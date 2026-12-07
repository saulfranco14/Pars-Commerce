import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/app/api/platform/_lib";
import { createAdminClient } from "@/lib/supabase/admin";

import { giveCredit } from "@/features/domicilio/services/paymentService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { CreditInput } from "@/features/domicilio/interfaces/payments";

export async function POST(request: Request) {
  const gate = await requirePlatformAdmin();
  if ("error" in gate) return gate.error;
  const body = (await request.json().catch(() => null)) as CreditInput | null;
  if (!body) return NextResponse.json({ error: "Revisa los datos." }, { status: 400 });
  const result = await giveCredit(createAdminClient(), gate.user.id, body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
