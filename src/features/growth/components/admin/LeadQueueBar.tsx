"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { leadPath } from "@/features/growth/constants/routes";
import { readQueue } from "@/features/growth/services/leadQueue";

import type { LeadQueue, LeadQueueBarProps } from "@/features/growth/interfaces/leadQueue";

const arrow = "inline-flex h-11 w-11 items-center justify-center rounded-xl text-foreground hover:bg-border-soft/60 focus-visible:outline-2 focus-visible:outline-accent";

/** «1 de 8 para hoy» with arrows: the list being worked, without going back to it. Hidden when there is only one. */
export function LeadQueueBar({ leadId, className = "" }: LeadQueueBarProps) {
  const [queue, setQueue] = useState<LeadQueue | null>(null);

  useEffect(() => {
    setQueue(readQueue());
  }, [leadId]);

  const index = queue ? queue.items.findIndex((item) => item.id === leadId) : -1;
  if (!queue || index < 0 || queue.items.length < 2) return null;
  const previous = queue.items[index - 1];
  const next = queue.items[index + 1];

  return (
    <nav aria-label={`Fila: ${queue.label}`} className={`flex min-h-12 items-center rounded-2xl md:border md:border-border md:bg-surface ${className}`}>
      {previous ? (
        <Link href={leadPath(previous.id)} aria-label={`Anterior: ${previous.name}`} className={`${arrow} hidden md:inline-flex`}><ChevronLeft className="h-4.5 w-4.5" aria-hidden /></Link>
      ) : (
        <span aria-hidden className={`${arrow} hidden opacity-30 md:inline-flex`}><ChevronLeft className="h-4.5 w-4.5" /></span>
      )}
      <span className="whitespace-nowrap px-1 text-sm text-muted-foreground"><b className="text-foreground tabular-nums">{index + 1} de {queue.items.length}</b> {queue.label.toLocaleLowerCase("es-MX")}</span>
      {next ? (
        <Link href={leadPath(next.id)} aria-label={`Siguiente: ${next.name}`} className={arrow}><ChevronRight className="h-4.5 w-4.5" aria-hidden /></Link>
      ) : (
        <span aria-hidden className={`${arrow} opacity-30`}><ChevronRight className="h-4.5 w-4.5" /></span>
      )}
    </nav>
  );
}
