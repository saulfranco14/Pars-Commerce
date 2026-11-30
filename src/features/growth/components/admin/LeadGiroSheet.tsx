"use client";

import { useState } from "react";
import { Store } from "lucide-react";

import { FormSheet } from "@/components/ui/FormSheet";
import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";
import { GiroRadioGroup } from "@/features/growth/components/admin/GiroRadioGroup";

import type { LeadGiroSheetProps } from "@/features/growth/interfaces/lead";

export function LeadGiroSheet({ isOpen, currentGiro, busy, onClose, onSubmit }: LeadGiroSheetProps) {
  const [selected, setSelected] = useState(currentGiro);

  async function save() {
    if (await onSubmit(selected)) onClose();
  }

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Corregir giro"
      description="Cambia los productos de su «Para ti», incluso en los links que ya le mandaste, y los textos que dependen del giro."
      icon={Store}
      footer={
        <button type="button" disabled={busy || selected === currentGiro} onClick={() => void save()} className={`${adminActionButtonPrimary} w-full`}>
          {busy ? "Guardando…" : "Guardar giro"}
        </button>
      }
    >
      <GiroRadioGroup value={selected} onChange={setSelected} />
    </FormSheet>
  );
}
