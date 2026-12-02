"use client";

import { PauseCircle } from "lucide-react";

import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { formatPauseEnd, pauseEnd } from "@/features/growth/helpers/whatsappPace";
import { WHATSAPP_PAUSE_OPTIONS } from "@/features/growth/constants/whatsappPace";

import type { WhatsappPauseSheetProps } from "@/features/growth/interfaces/whatsappPace";

/** «Pausar WhatsApp»: one tap per length; while paused, the same sheet resumes it. */
export function WhatsappPauseSheet({ isOpen, pace, busy, error, onClose, onPick }: WhatsappPauseSheetProps) {
  const paused = pace?.blocked === "pause" && pace.waitUntil;

  async function pick(choice: Parameters<typeof onPick>[0]) {
    if (await onPick(choice)) onClose();
  }

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title={paused ? "Tu WhatsApp está en pausa" : "Pausar WhatsApp"}
      description={
        paused
          ? `Hasta ${formatPauseEnd(pace.waitUntil as Date)}. Mientras, llama y visita.`
          : "Si WhatsApp te restringió o te pidió esperar, pausa aquí. Al volver de una pausa larga empiezas con 5 al día y subes 5 cada día."
      }
      icon={PauseCircle}
      maxWidth="max-w-md"
      footer={paused ? <button type="button" disabled={busy} onClick={() => void pick(null)} className={`${adminActionButtonSecondary} w-full`}>{busy ? "Guardando…" : "Reanudar"}</button> : undefined}
    >
      <div className="grid gap-3">
        {error ? <Notification tone="error" message={error} /> : null}
        <ul className="divide-y divide-border-soft overflow-hidden rounded-xl border border-border">
          {WHATSAPP_PAUSE_OPTIONS.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void pick(option.value)}
                className="grid min-h-14 w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2.5 text-left transition-colors hover:bg-border-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="text-sm font-semibold text-foreground">{option.label}</span>
                <span className="text-xs text-muted-foreground">hasta {formatPauseEnd(pauseEnd(option.value))}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </FormSheet>
  );
}
