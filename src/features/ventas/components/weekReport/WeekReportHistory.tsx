"use client";

import { ChevronRight, History } from "lucide-react";

import { FormSheet } from "@/components/ui/FormSheet";
import { dayLabel } from "@/features/ventas/components/weekReport/WeekReportBars";

import { formatPeso } from "@/lib/formatPeso";

import type { WeekReportView } from "@/features/ventas/interfaces/weekReport";

interface WeekReportHistoryProps {
  isOpen: boolean;
  history: WeekReportView["history"];
  onClose: () => void;
  onPick: (id: string) => void;
}

/** Older Monday reports; opening one never spends a refresh. */
export function WeekReportHistory({ isOpen, history, onClose, onPick }: WeekReportHistoryProps) {
  return (
    <FormSheet isOpen={isOpen} onClose={onClose} icon={History} title="Reportes anteriores" description="Los reportes de cada lunes. Verlos no gasta actualizaciones.">
      {history.length ? (
        <ul className="grid gap-2">
          {history.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => { onPick(item.id); onClose(); }} className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left hover:border-accent/40">
                <span className="grid">
                  <span className="text-sm font-bold text-foreground">{dayLabel(item.period.from)} al {dayLabel(item.period.to)}</span>
                  <span className="text-xs text-muted-foreground">Vendió {formatPeso(item.total)}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Todavía no hay reportes de lunes anteriores.</p>
      )}
    </FormSheet>
  );
}
