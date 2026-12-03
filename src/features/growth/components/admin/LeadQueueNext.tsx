"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";

import { leadPath } from "@/features/growth/constants/routes";
import { endQueue, readQueue } from "@/features/growth/services/leadQueue";
import { backToLeads } from "@/features/growth/services/leadsReturn";

import type { LeadQueueItem } from "@/features/growth/interfaces/leadQueue";

/** Once something was done here: straight to the next one in the list, or back to it at the end. */
export function LeadQueueNext({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [next, setNext] = useState<LeadQueueItem | "end" | null>(null);

  useEffect(() => {
    const items = readQueue()?.items ?? [];
    const index = items.findIndex((item) => item.id === leadId);
    setNext(index < 0 || items.length < 2 ? null : items[index + 1] ?? "end");
  }, [leadId]);

  if (!next) return null;
  if (next === "end") {
    return (
      <button type="button" onClick={() => { endQueue(); backToLeads(router); }} className={`${adminActionButtonPrimary} w-full sm:w-auto sm:justify-self-start`}>
        Terminar
      </button>
    );
  }
  return (
    <Link href={leadPath(next.id)} className={`${adminActionButtonPrimary} w-full min-w-0 sm:w-auto sm:justify-self-start`}>
      <span className="truncate">Siguiente: {next.name}</span><ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </Link>
  );
}
