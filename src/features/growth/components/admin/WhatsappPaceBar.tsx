"use client";

import { PauseCircle } from "lucide-react";

import { adminActionButtonText } from "@/components/admin/actionButtonClasses";

import type { WhatsappPaceBarProps } from "@/features/growth/interfaces/whatsappPace";

/** «7 de 20 hoy · 7 en esta hora, máx. 10» with the day's bar and the pause button. */
export function WhatsappPaceBar({ pace, onPause }: WhatsappPaceBarProps) {
  const sent = pace?.sentToday ?? 0;
  const cap = pace?.dailyCap ?? 20;
  const progress = Math.min(100, Math.round((sent / Math.max(cap, 1)) * 100));
  const full = sent >= cap;

  return (
    <div className="grid gap-1.5 border-t border-border-soft pt-2 lg:min-w-72 lg:border-0 lg:pt-0" aria-label="Ritmo de WhatsApp">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm tabular-nums text-muted-foreground">
          <b className="text-foreground">{sent} de {cap}</b> hoy
          {pace ? <span> · {pace.sentLastHour} en esta hora, máx. {pace.hourCap}</span> : null}
        </p>
        <button type="button" onClick={onPause} className={`${adminActionButtonText} -my-1 shrink-0 px-2`}>
          <PauseCircle className="h-4 w-4" aria-hidden />{pace?.blocked === "pause" ? "En pausa" : "Pausar"}
        </button>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-border-soft" role="progressbar" aria-valuenow={sent} aria-valuemax={cap} aria-label="Tope del día">
        <div className={`h-full rounded-full ${full ? "bg-emerald-600" : "bg-accent"}`} style={{ width: `${progress}%` }} />
      </div>
      {pace?.returning ? <p className="text-xs text-muted-foreground">Regresas de una pausa: hoy tu tope es {cap} y sube 5 cada día.</p> : null}
    </div>
  );
}
