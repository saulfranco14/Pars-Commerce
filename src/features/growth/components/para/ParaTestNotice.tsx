"use client";

import { RotateCcw } from "lucide-react";

import { useTestProspect } from "@/features/growth/hooks/useTestProspect";
import { Notification } from "@/components/ui/Notification";

/** Only on a «Prueba de prospecto» page: says it doesn't count and starts the same giro over. */
export function ParaTestNotice({ giro }: { giro: string }) {
  const test = useTestProspect();
  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-6">
      <Notification
        tone={test.error ? "error" : "warning"}
        title="Página de prueba"
        message={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>
              {test.error ?? "No cuenta en tus números ni manda alertas."}
            </span>
            <button
              type="button"
              disabled={test.busy}
              onClick={() => void test.open(giro)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-current px-3 text-sm font-semibold disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              {test.busy ? "Reiniciando…" : "Reiniciar"}
            </button>
          </span>
        }
      />
    </div>
  );
}
