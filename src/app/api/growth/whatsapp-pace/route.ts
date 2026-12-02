import { NextResponse } from "next/server";

import { readJson } from "@/lib/readJson";
import { requireGrowthMember } from "@/app/api/growth/_lib";

import { serviceErrorToResponse } from "@/features/qr/services/serviceErrorToResponse";
import { loadWhatsappPaceInput, setWhatsappPause } from "@/features/growth/services/whatsappPaceService";

import type { WhatsappPauseChoice } from "@/features/growth/interfaces/whatsappPace";

/** This person's WhatsApp pace: sends today and in the last hour, and their pause. */
export async function GET() {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  return NextResponse.json(await loadWhatsappPaceInput(gate.db, gate.actor));
}

/** `{ pause: "hour" | "tomorrow" | "3days" | "week" }` pauses their WhatsApp; `{ pause: null }` resumes it. */
export async function POST(request: Request) {
  const gate = await requireGrowthMember();
  if ("error" in gate) return gate.error;
  const body = await readJson<{ pause?: unknown }>(request);
  if (!body || !("pause" in body)) return NextResponse.json({ error: "Elige cuánto tiempo pausar." }, { status: 400 });
  const choice = body.pause === null ? null : typeof body.pause === "string" ? (body.pause as WhatsappPauseChoice) : undefined;
  if (choice === undefined) return NextResponse.json({ error: "Elige cuánto tiempo pausar." }, { status: 400 });
  const result = await setWhatsappPause(gate.db, gate.actor, choice);
  if (!result.ok) return serviceErrorToResponse(result.error);
  return NextResponse.json(await loadWhatsappPaceInput(gate.db, gate.actor));
}
