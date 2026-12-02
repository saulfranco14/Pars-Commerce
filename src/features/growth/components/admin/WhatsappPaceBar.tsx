"use client";

import { PauseCircle } from "lucide-react";

import type { WhatsappPaceBarProps } from "@/features/growth/interfaces/whatsappPace";

/** «2 de 20 hoy» with the day's bar, «2 de 10 esta hora» and the pause button, in one block. */
export function WhatsappPaceBar({ pace, onPause }: WhatsappPaceBarProps) {
  const sent = pace?.sentToday ?? 0;
  const cap = pace?.dailyCap ?? 20;
  const progress = Math.min(100, Math.round((sent / Math.max(cap, 1)) * 100));
  const full = sent >= cap;

  return (
    <div className="grid gap-1" aria-label="Ritmo de WhatsApp">
      <div className="flex items-center gap-3 rounded-xl bg-surface-raised py-1.5 pl-3 pr-1.5">
        <div className="grid min-w-0 flex-1 gap-1">
          <p className="text-sm tabular-nums text-muted-foreground">
            <b className="text-foreground">{sent} de {cap}</b> hoy
            {pace ? <span className="sm:hidden"> · {pace.sentLastHour} de {pace.hourCap} esta hora</span> : null}
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border-soft" role="progressbar" aria-valuenow={sent} aria-valuemax={cap} aria-label="Tope del día">
            <div className={`h-full rounded-full ${full ? "bg-emerald-600" : "bg-accent"}`} style={{ width: `${progress}%` }} />
          </div>
        </div>
        {pace ? <p className="hidden shrink-0 text-xs leading-tight tabular-nums text-muted-foreground sm:block">{pace.sentLastHour} de {pace.hourCap}<br />esta hora</p> : null}
        <button type="button" onClick={onPause} className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-foreground transition-colors hover:bg-border-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50">
          <PauseCircle className="h-4 w-4" aria-hidden />{pace?.blocked === "pause" ? "En pausa" : "Pausar"}
        </button>
      </div>
      {pace?.returning ? <p className="px-1 text-xs text-muted-foreground">Regresas de una pausa: hoy tu tope es {cap} y sube 5 cada día.</p> : null}
    </div>
  );
}
