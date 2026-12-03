"use client";

import { PARA_PAGE_HINT, PARA_PAGE_LABEL } from "@/features/growth/constants/paraPages";

import type { PagePickerProps, ParaPageOption } from "@/features/growth/interfaces/paraPages";

function hint(option: ParaPageOption): string {
  if (!option.available) return "No visitas ahí";
  if (option.state === "suggested") return "Sugerida";
  if (option.state === "seen") return "Ya la vio";
  if (option.state === "sent") return "Ya se la mandaste";
  return PARA_PAGE_HINT[option.page];
}

/** «El link lo lleva a»: the page this message opens; changing it brings the text written for that page. */
export function PagePicker({ options, value, disabled, onChange }: PagePickerProps) {
  if (!options.length) return null;
  return (
    <fieldset disabled={disabled} className="grid min-w-0 gap-2">
      <legend className="pb-2 text-[13px] font-bold text-foreground">El link lo lleva a</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const chosen = option.page === value;
          return (
            <button
              key={option.page}
              type="button"
              aria-pressed={chosen}
              disabled={!option.available}
              onClick={() => { if (!chosen) onChange(option.page); }}
              className={`min-h-13 cursor-pointer rounded-xl border-2 px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 ${chosen ? "border-accent bg-accent/8 text-accent" : "border-border bg-surface text-foreground hover:border-accent/40"}`}
            >
              <span className={`block text-sm leading-tight ${chosen ? "font-bold" : "font-semibold"}`}>{PARA_PAGE_LABEL[option.page]}</span>
              <span className={`block text-xs leading-tight ${chosen ? "font-semibold" : "text-muted-foreground"}`}>{hint(option)}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
