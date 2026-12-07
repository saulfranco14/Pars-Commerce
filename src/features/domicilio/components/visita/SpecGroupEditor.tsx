"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";

import { adminActionButtonIcon } from "@/components/admin/actionButtonClasses";
import { visitCard, visitChip } from "@/features/domicilio/constants/visitClasses";

import type { SpecGroupEditorProps } from "@/features/domicilio/interfaces/visitComponents";

/** One question for the neighbor («Corte»): its options as chips and whether one or several can be picked. */
export function SpecGroupEditor({ label, choices, multiple, onAddChoice, onRemoveChoice, onToggleMultiple, onRemove }: SpecGroupEditorProps) {
  const [draft, setDraft] = useState("");

  function add() {
    if (!draft.trim()) return;
    onAddChoice(draft);
    setDraft("");
  }

  return (
    <section className={`${visitCard} grid gap-3`}>
      <div className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate font-bold text-foreground">{label}</h3>
        <button type="button" onClick={onToggleMultiple} className="min-h-11 cursor-pointer rounded-lg px-2 text-xs font-semibold text-accent hover:bg-accent/5">
          {multiple ? "Elige varios" : "Elige uno"}
        </button>
        <button type="button" onClick={onRemove} aria-label={`Quitar ${label}`} className={adminActionButtonIcon}>
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <button key={choice} type="button" onClick={() => onRemoveChoice(choice)} aria-label={`Quitar ${choice}`} className={visitChip(true)}>
            {choice}
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
          maxLength={40}
          placeholder="Otra opción"
          aria-label={`Otra opción de ${label}`}
          className="input-form min-h-11 min-w-0 flex-1 rounded-lg px-3 text-base text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/30"
        />
        <button type="button" onClick={add} aria-label={`Agregar opción a ${label}`} className={adminActionButtonIcon}>
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}
