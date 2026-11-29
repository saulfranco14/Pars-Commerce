"use client";

import { useSyncExternalStore } from "react";

const SEEN_KEY = "tlaco:week-report-menu-seen";
const SEEN_EVENT = "tlaco:week-report-seen";

function subscribe(onChange: () => void) {
  window.addEventListener(SEEN_EVENT, onChange);
  return () => window.removeEventListener(SEEN_EVENT, onChange);
}

function readSeen(): boolean {
  try {
    return Boolean(localStorage.getItem(SEEN_KEY));
  } catch {
    return true;
  }
}

/** Remembers on this device that the person already opened the Monday report. */
export function markReportSeen() {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

/** False until the report is opened on this device; the menu marks it «Nuevo». */
export function useReportSeen(): boolean {
  return useSyncExternalStore(subscribe, readSeen, () => true);
}
