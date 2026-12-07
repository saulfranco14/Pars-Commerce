import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

import { deliveryDb, isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { askForBusiness } from "@/features/domicilio/services/missingBusinessService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { MissingBusinessInput } from "@/features/domicilio/interfaces/neighborhood";

export async function POST(request: Request) {
  if (!isDeliveryEnabled()) return NextResponse.json({ error: "No encontrado." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as MissingBusinessInput | null;
  if (!body) return NextResponse.json({ error: "Revisa los datos." }, { status: 400 });
  const result = await askForBusiness(deliveryDb(createAdminClient()), body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json({ ok: true }, { status: 201 });
}
