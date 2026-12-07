import { NextResponse } from "next/server";

import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { searchZone } from "@/features/domicilio/services/neighborhoodService";

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(request: Request) {
  if (!isDeliveryEnabled()) return NextResponse.json({ error: "No encontrado." }, { status: 404 });
  const params = new URL(request.url).searchParams;
  const zoneId = params.get("zona") ?? "";
  const query = (params.get("q") ?? "").slice(0, 60);
  if (!UUID.test(zoneId)) return NextResponse.json({ error: "Elige tu colonia." }, { status: 400 });
  return NextResponse.json(await searchZone(zoneId, query), { headers: { "Cache-Control": "public, max-age=60" } });
}
