import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { readJson } from "@/lib/readJson";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { growthDb } from "@/features/growth/services/growthDb";
import { startFromFlyer } from "@/features/growth/services/flyerService";

/** Public: a business that scanned a flyer gives its name, giro and WhatsApp and gets its page. */
export async function POST(request: Request) {
  const body = await readJson<unknown>(request);
  const result = await startFromFlyer(growthDb(createAdminClient()), body);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(result.data);
}
