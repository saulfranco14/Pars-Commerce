import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

import { listOwner } from "@/features/domicilio/helpers/listOwner";
import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { addToList, getList, removeFromList, setListQuantity } from "@/features/domicilio/services/listService";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";

import type { ListLineInput, NeighborList } from "@/features/domicilio/interfaces/list";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

/** The device id is the only key to a list; the carts are read with the admin client. */
function ownerOf(request: Request): string | NextResponse {
  if (!isDeliveryEnabled()) return NextResponse.json({ error: "No encontrado." }, { status: 404 });
  return listOwner(request.headers.get("x-fingerprint-id")) ?? NextResponse.json({ error: "Recarga la página." }, { status: 400 });
}

function reply(result: ServiceResult<NeighborList>) {
  return result.ok ? NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } }) : serviceErrorToResponse(result.error);
}

export async function GET(request: Request) {
  const owner = ownerOf(request);
  if (typeof owner !== "string") return owner;
  return reply(await getList(createAdminClient(), owner));
}

export async function POST(request: Request) {
  const owner = ownerOf(request);
  if (typeof owner !== "string") return owner;
  const body = (await request.json().catch(() => null)) as ListLineInput | null;
  if (!body?.tenantId || !body.productId) return NextResponse.json({ error: "Elige un producto." }, { status: 400 });
  return reply(await addToList(createAdminClient(), owner, body));
}

export async function PATCH(request: Request) {
  const owner = ownerOf(request);
  if (typeof owner !== "string") return owner;
  const body = (await request.json().catch(() => null)) as { itemId?: string; quantity?: number } | null;
  if (!body?.itemId || typeof body.quantity !== "number") return NextResponse.json({ error: "Elige un producto." }, { status: 400 });
  return reply(await setListQuantity(createAdminClient(), owner, body.itemId, body.quantity));
}

export async function DELETE(request: Request) {
  const owner = ownerOf(request);
  if (typeof owner !== "string") return owner;
  const itemId = new URL(request.url).searchParams.get("item");
  if (!itemId) return NextResponse.json({ error: "Elige un producto." }, { status: 400 });
  return reply(await removeFromList(createAdminClient(), owner, itemId));
}
