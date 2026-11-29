import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/** Notices a person closed, kept on the account so they stay closed on every device. */
export const NOTICE_KEYS = ["week_report_intro"] as const;
export type NoticeKey = (typeof NOTICE_KEYS)[number];

export function isNoticeKey(value: unknown): value is NoticeKey {
  return typeof value === "string" && (NOTICE_KEYS as readonly string[]).includes(value);
}

export async function dismissedNotices(admin: SupabaseClient, userId: string): Promise<NoticeKey[]> {
  const { data } = await admin.from("user_notice_dismissals").select("notice_key").eq("user_id", userId);
  return (data ?? []).map((row) => row.notice_key as string).filter(isNoticeKey);
}

export async function dismissNotice(admin: SupabaseClient, userId: string, key: NoticeKey): Promise<void> {
  const { error } = await admin.from("user_notice_dismissals").upsert({ user_id: userId, notice_key: key }, { onConflict: "user_id,notice_key", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}
