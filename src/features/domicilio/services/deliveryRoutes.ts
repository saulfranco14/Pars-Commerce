import { NextResponse } from "next/server";

import { listOwner } from "@/features/domicilio/helpers/listOwner";
import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { createClient } from "@/lib/supabase/server";

import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const NO_STORE = { "Cache-Control": "no-store" };

/** Off switch first, then the device id: the only key to a neighbor's list, profile and lists. */
export function deviceOwner(request: Request): string | NextResponse {
  if (!isDeliveryEnabled()) return NextResponse.json({ error: "No encontrado." }, { status: 404 });
  return listOwner(request.headers.get("x-fingerprint-id")) ?? NextResponse.json({ error: "Recarga la página." }, { status: 400 });
}

export function deliveryOff(): NextResponse | null {
  return isDeliveryEnabled() ? null : NextResponse.json({ error: "No encontrado." }, { status: 404 });
}

/** The signed-in person; the services decide whether they deliver. */
export async function signedInUser(): Promise<{ id: string } | NextResponse> {
  const off = deliveryOff();
  if (off) return off;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { id: user.id } : NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
}

export function reply<T>(result: ServiceResult<T>, status = 200) {
  return result.ok ? NextResponse.json(result.data, { status, headers: NO_STORE }) : serviceErrorToResponse(result.error);
}

export async function readJson<T>(request: Request): Promise<T | null> {
  return (await request.json().catch(() => null)) as T | null;
}

export const badRequest = (message: string) => NextResponse.json({ error: message }, { status: 400 });

export function formFile(form: FormData, name: string): File | null {
  const value = form.get(name);
  return value instanceof File && value.size > 0 ? value : null;
}

export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}
