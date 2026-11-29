import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/crypto/safeEqual";

import { runMondayBatch } from "@/features/ventas/services/weekReportService";

export const maxDuration = 60;

/** Called by pg_cron on Monday mornings (week_report_cron_tick); each call builds what fits in 45 s. */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!safeEqual(request.headers.get("x-cron-secret") ?? bearer, secret)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const result = await runMondayBatch(createAdminClient(), { budgetMs: 45_000 });
    return NextResponse.json({ ran_at: new Date().toISOString(), ...result });
  } catch (error) {
    console.error("[ventas] monday batch failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "batch failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
