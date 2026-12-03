"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";

import { useMyPoint } from "@/features/growth/hooks/useMyPoint";
import { searchWords } from "@/features/growth/helpers/leadSearch";
import { searchKey } from "@/features/growth/services/growthClient";
import { readRecentLeads } from "@/features/growth/services/recentLeads";
import { swrFetcher } from "@/lib/swrFetcher";

import type { LeadSearchFilter, LeadSearchResult, RecentLead } from "@/features/growth/interfaces/leadSearch";

const DEBOUNCE_MS = 250;
const CONTACTED: Record<LeadSearchFilter, boolean | null> = { todos: null, contactados: true, nuevos: false };

/** What is typed → matches nearest first; with nothing typed, who is around and who was opened last. */
export function useLeadSearch() {
  const me = useMyPoint();
  const [text, setText] = useState("");
  const [settled, setSettled] = useState("");
  const [filter, setFilter] = useState<LeadSearchFilter>("todos");
  const [recent, setRecent] = useState<RecentLead[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => setRecent(readRecentLeads()), []);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const words = useMemo(() => searchWords(settled), [settled]);
  const typed = words.join("").length >= 2;
  const key = typed
    ? searchKey({ q: settled, point: me.point, contacted: CONTACTED[filter] })
    : me.point && !settled ? searchKey({ q: "", point: me.point, contacted: null }) : null;
  const { data, error, isLoading } = useSWR<LeadSearchResult>(key, swrFetcher, { keepPreviousData: typed, revalidateOnFocus: false });

  const hits = useMemo(() => data?.hits ?? [], [data]);
  const active = hits.find((hit) => hit.id === activeId) ?? hits[0] ?? null;

  return {
    me,
    text,
    setText,
    filter,
    setFilter,
    recent,
    words,
    typed,
    hits,
    /** Counts mean nothing until the first answer. */
    loaded: Boolean(data),
    total: data?.total ?? 0,
    contacted: data?.contacted ?? 0,
    searching: isLoading || text.trim() !== settled,
    error,
    active,
    setActive: setActiveId,
    /** Arrow keys walk the list. */
    move(by: 1 | -1) {
      if (!hits.length) return;
      const index = hits.findIndex((hit) => hit.id === active?.id);
      setActiveId(hits[Math.min(Math.max(index + by, 0), hits.length - 1)].id);
    },
  };
}
