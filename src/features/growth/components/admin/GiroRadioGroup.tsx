"use client";

import { Check } from "lucide-react";

import { GIRO_COPY, GIRO_KEYS } from "@/features/growth/constants/giroCopy";

import type { GiroRadioGroupProps } from "@/features/growth/interfaces/lead";

/** The prospecting giros as two columns of choices. */
export function GiroRadioGroup({ value, onChange }: GiroRadioGroupProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Giro del negocio"
      className="grid grid-cols-2 gap-2"
    >
      {GIRO_KEYS.map((key) => {
        const active = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(key)}
            className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-semibold transition-colors ${
              active
                ? "border-accent bg-accent/10 text-foreground"
                : "border-border bg-surface text-muted-foreground hover:bg-border-soft/50"
            }`}
          >
            {GIRO_COPY[key].label}
            {active ? (
              <Check className="h-4 w-4 shrink-0 text-accent" aria-hidden />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
