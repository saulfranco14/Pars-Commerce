"use client";

import { useEffect, useSyncExternalStore } from "react";
import useSWR from "swr";

import { swrFetcher } from "@/lib/swrFetcher";
import { dismissNotice, noticesKey } from "@/features/ventas/services/weekReportClientService";

const CLOSED_EVENT = "tlaco:notice-closed";
const localKey = (key: string) => `tlaco:notice-closed:${key}`;

function readLocal(key: string): boolean {
  try {
    return localStorage.getItem(localKey(key)) === "1";
  } catch {
    return false;
  }
}

function writeLocal(key: string) {
  try {
    localStorage.setItem(localKey(key), "1");
  } catch {
    /* storage blocked: the account still remembers it */
  }
  window.dispatchEvent(new Event(CLOSED_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CLOSED_EVENT, onChange);
  return () => window.removeEventListener(CLOSED_EVENT, onChange);
}

/**
 * A notice that stays closed on every device once its person closes it. The account is the source of truth;
 * this device's copy only decides whether to hold its place with a skeleton while the account answers.
 */
export function useAccountNotice(key: string, enabled: boolean) {
  const closedHere = useSyncExternalStore(subscribe, () => readLocal(key), () => true);
  const notices = useSWR<{ dismissed: string[] }>(enabled ? noticesKey : null, swrFetcher, { revalidateOnFocus: false });
  const dismissed = Boolean(notices.data?.dismissed.includes(key));
  useEffect(() => {
    if (dismissed && !closedHere) writeLocal(key);
  }, [dismissed, closedHere, key]);

  async function close() {
    writeLocal(key);
    await notices.mutate({ dismissed: [...(notices.data?.dismissed ?? []), key] }, { revalidate: false });
    await dismissNotice(key).catch(() => notices.mutate());
  }

  return {
    show: enabled && Boolean(notices.data) && !dismissed,
    loading: enabled && !notices.data && !closedHere,
    close,
    ready: Boolean(notices.data),
  };
}
