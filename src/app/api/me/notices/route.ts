import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { dismissedNotices, dismissNotice, isNoticeKey } from "@/lib/notices/userNotices";
import { readJson } from "@/lib/readJson";

async function currentUser() {
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  return user;
}

/** Notices this person already closed, on any device. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ dismissed: await dismissedNotices(createAdminClient(), user.id) });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await readJson(request)) as { key?: unknown } | null;
  if (!isNoticeKey(body?.key)) return NextResponse.json({ error: "Aviso desconocido" }, { status: 400 });
  try {
    await dismissNotice(createAdminClient(), user.id, body.key);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[notices] dismiss failed:", error);
    return NextResponse.json({ error: "No pudimos guardar que lo cerró." }, { status: 500 });
  }
}
