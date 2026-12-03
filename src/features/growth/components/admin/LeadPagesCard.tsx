import { Check, Send } from "lucide-react";

import { dayWord } from "@/features/growth/helpers/leadSearch";
import { PARA_PAGE_LABEL } from "@/features/growth/constants/paraPages";

import type { LeadPagesCardProps, PageJourneyRow } from "@/features/growth/interfaces/paraPages";

const BADGE: Record<PageJourneyRow["status"], string> = {
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  sent: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  now: "bg-accent/12 text-accent",
  pending: "bg-border-soft/70 text-muted-foreground",
};

/** «Qué le has mandado y qué hizo»: one row per page its link can open, and which one comes now. */
export function LeadPagesCard({ rows, notes }: LeadPagesCardProps) {
  return (
    <section className="grid gap-1 rounded-2xl border border-border bg-surface p-4 sm:px-6 sm:py-5" aria-label="Sus páginas">
      <h3 className="pb-1 text-base font-bold text-foreground sm:text-lg">Qué le has mandado y qué hizo</h3>
      <ol className="divide-y divide-border-soft">
        {rows.map((row, index) => (
          <li key={row.page} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3.5 py-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto]">
            <span aria-hidden className={`row-span-2 flex h-10 w-10 items-center justify-center self-start rounded-xl text-base font-extrabold sm:row-span-1 ${BADGE[row.status]}`}>
              {row.status === "done" ? <Check className="h-4.5 w-4.5" strokeWidth={2.75} /> : row.status === "sent" ? <Send className="h-4 w-4" /> : index + 1}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-foreground">{PARA_PAGE_LABEL[row.page]}</p>
              <p className="text-sm leading-snug text-muted-foreground">{row.detail}</p>
            </div>
            {row.status === "now" ? (
              <span className="col-start-2 mt-1.5 justify-self-start rounded-full bg-accent/12 px-2.5 py-1 text-[13px] font-bold text-accent sm:col-start-auto sm:mt-0">Toca ahora</span>
            ) : (
              <span className="col-start-2 text-[13px] text-muted-foreground first-letter:uppercase sm:col-start-auto">{row.at ? dayWord(row.at) : "Sin mandar"}</span>
            )}
          </li>
        ))}
      </ol>
      {notes.length ? <div className="grid gap-1 rounded-xl bg-surface-raised px-3.5 py-3">{notes.map((note) => <p key={note} className="text-sm text-foreground wrap-break-word">{note}</p>)}</div> : null}
    </section>
  );
}
