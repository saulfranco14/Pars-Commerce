"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight, MessageSquareReply, Phone } from "lucide-react";

import { useLeadBoard } from "@/features/growth/hooks/useLeadBoard";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { groupDueLeads } from "@/features/growth/helpers/followUpList";
import { pageActivityPhrase } from "@/features/growth/helpers/pageActivity";
import { giroCopy } from "@/features/growth/constants/giroCopy";
import { PROSPECTING_PATH, leadPath } from "@/features/growth/constants/routes";

import type { GrowthLead } from "@/features/growth/interfaces/lead";
import type { SweepAsideProps } from "@/features/growth/interfaces/sweep";

const PREVIEW = 3;
const rowAction = "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";

function Row({ lead, hint, action }: { lead: GrowthLead; hint: string; action: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-2">
      <Link href={leadPath(lead.id)} className="grid min-w-0 hover:underline">
        <span className="truncate text-sm font-bold text-foreground">{formatBusinessName(lead.business_name)}</span>
        <span className="truncate text-xs text-muted-foreground">{hint}</span>
      </Link>
      {action}
    </li>
  );
}

/** What can't wait while sweeping: who opened their page (call) and who answered (reply), then what comes next. */
export function SweepAside({ upcoming, variant }: SweepAsideProps) {
  const { data: board } = useLeadBoard({});
  const grouped = useMemo(() => groupDueLeads(board?.due ?? []), [board]);
  const opened = grouped.opened.slice(0, PREVIEW);
  const replied = grouped.replied.slice(0, PREVIEW);

  if (variant === "banner") {
    if (!grouped.opened.length) return null;
    return (
      <Link href={`${PROSPECTING_PATH}?lista=caliente`} className="flex min-h-12 items-center justify-between gap-2 rounded-2xl border border-amber-300/70 bg-amber-50 px-4 text-sm font-semibold text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 lg:hidden">
        <span>{grouped.opened.length === 1 ? "1 abrió su página: llámale" : `${grouped.opened.length} abrieron su página: llámales`}</span>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
      </Link>
    );
  }

  return (
    <aside className="hidden min-w-0 content-start gap-3 lg:grid">
      {opened.length ? (
        <section className="grid gap-2.5 rounded-2xl border border-amber-300/70 bg-surface p-4" aria-label="Abrieron su página">
          <h3 className="text-sm font-bold text-foreground">Abrieron su página · {grouped.opened.length}</h3>
          <ul className="grid gap-2.5">
            {opened.map((lead, index) => (
              <Row
                key={lead.id}
                lead={lead}
                hint={pageActivityPhrase(lead) ?? "Abrió su página"}
                action={lead.phone_e164 ? (
                  <a href={`tel:${lead.phone_e164}`} className={`${rowAction} ${index === 0 ? "bg-accent text-accent-foreground hover:bg-accent/90" : "border border-border bg-surface text-foreground hover:bg-border-soft/60"}`}><Phone className="h-4 w-4" aria-hidden />Llamar</a>
                ) : null}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {replied.length ? (
        <section className="grid gap-2.5 rounded-2xl border border-border bg-surface p-4" aria-label="Respondieron">
          <h3 className="text-sm font-bold text-foreground">Respondieron · {grouped.replied.length}</h3>
          <ul className="grid gap-2.5">
            {replied.map((lead) => (
              <Row
                key={lead.id}
                lead={lead}
                hint={lead.next_step_note ?? "Te contestó"}
                action={<Link href={leadPath(lead.id)} className={`${rowAction} border border-border bg-surface text-foreground hover:bg-border-soft/60`}><MessageSquareReply className="h-4 w-4" aria-hidden />Contestar</Link>}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {upcoming.length ? (
        <section className="grid gap-2 rounded-2xl border border-border bg-surface p-4" aria-label="Siguen">
          <h3 className="text-sm font-bold text-foreground">Siguen</h3>
          <ul className="grid gap-1.5 text-sm">
            {upcoming.map((lead) => (
              <li key={lead.id} className="truncate text-foreground">{formatBusinessName(lead.business_name)} <span className="text-muted-foreground">· {giroCopy(lead.giro).label}</span></li>
            ))}
          </ul>
        </section>
      ) : null}
    </aside>
  );
}
