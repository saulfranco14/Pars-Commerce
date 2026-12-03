import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

import { growthDb } from "@/features/growth/services/growthDb";
import { visitCalendarFile } from "@/features/growth/services/paraVisitService";

/** «Recordarme»: the booked visit for the phone's calendar. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const file = await visitCalendarFile(growthDb(createAdminClient()), (await params).token);
  if (!file) return NextResponse.json({ error: "No hay una visita agendada." }, { status: 404 });
  return new NextResponse(file, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="visita-tlaco.ics"', "Cache-Control": "private, no-store" },
  });
}
