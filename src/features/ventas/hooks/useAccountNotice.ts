"use client";

import useSWR from "swr";

import { swrFetcher } from "@/lib/swrFetcher";
import { dismissNotice, noticesKey } from "@/features/ventas/services/weekReportClientService";

/** A notice that stays closed on every device once its person closes it. */
export function useAccountNotice(key: string, enabled: boolean) {
  const notices = useSWR<{ dismissed: string[] }>(enabled ? noticesKey : null, swrFetcher, { revalidateOnFocus: false });
  const closed = !notices.data || notices.data.dismissed.includes(key);

  async function close() {
    await notices.mutate({ dismissed: [...(notices.data?.dismissed ?? []), key] }, { revalidate: false });
    await dismissNotice(key).catch(() => notices.mutate());
  }

  return { show: enabled && !closed, close, ready: Boolean(notices.data) };
}
