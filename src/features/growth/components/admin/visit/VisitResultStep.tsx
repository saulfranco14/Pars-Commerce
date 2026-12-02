"use client";

import { useState } from "react";
import { Check } from "lucide-react";

import { Notification } from "@/components/ui/Notification";
import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";

import { VISIT_RESULTS } from "@/features/growth/constants/visit";

import type { VisitResult, VisitResultStepProps } from "@/features/growth/interfaces/visit";

/** «¿Cómo te fue?»: one choice, then on to the next stop of the route. */
export function VisitResultStep({ businessName, busy, error, nextName, onSubmit }: VisitResultStepProps) {
  const [picked, setPicked] = useState<VisitResult | null>(null);

  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <p className="text-sm font-semibold text-muted-foreground">{businessName}</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">¿Cómo te fue?</h1>
      </div>

      {error ? <Notification tone="error" message={error} /> : null}

      <div role="radiogroup" aria-label="Resultado de la visita" className="grid gap-2">
        {VISIT_RESULTS.map((option) => {
          const active = option.value === picked;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPicked(option.value)}
              className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 text-left text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${active ? "border-accent bg-accent/10 text-accent" : "border-border bg-surface text-foreground hover:bg-border-soft/40"}`}
            >
              {option.label}
              {active ? <Check className="h-5 w-5 shrink-0" aria-hidden /> : null}
            </button>
          );
        })}
      </div>

      <p className="text-sm text-muted-foreground">«Lo va a pensar» y «Le dejé el volante» te lo regresan en 3 días para una llamada, no para otro WhatsApp.</p>

      <div className="sticky bottom-0 -mx-4 grid gap-1 border-t border-border-soft bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        {nextName ? <p className="truncate text-center text-xs text-muted-foreground sm:text-right">Siguiente: <span className="font-semibold text-foreground">{nextName}</span></p> : null}
        <button type="button" disabled={!picked || busy} onClick={() => picked && onSubmit(picked)} className={`${adminActionButtonPrimary} w-full sm:ml-auto sm:flex sm:w-auto`}>
          {busy ? "Guardando…" : nextName ? "Siguiente" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
