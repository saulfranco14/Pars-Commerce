"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";

import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";
import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";

import type { LeadReferenceSheetProps } from "@/features/growth/interfaces/leadPlace";

/** What to look for when the address is not enough. */
export function LeadReferenceSheet({ isOpen, reference, busy, onClose, onSubmit }: LeadReferenceSheetProps) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (isOpen) setText(reference ?? "");
  }, [isOpen, reference]);

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Referencia"
      description="Lo que te ayuda a reconocerlo al llegar. También sirve para buscarlo."
      icon={MapPin}
      footer={<button type="submit" form="lead-reference" disabled={busy} className={`${adminActionButtonPrimary} min-h-12 w-full`}>{busy ? "Guardando…" : "Guardar"}</button>}
    >
      <form
        id="lead-reference"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await onSubmit(text.trim())) onClose();
        }}
      >
        <FormInput label="Qué hay cerca" value={text} maxLength={160} autoFocus placeholder="Entre qué calles, frente a qué, color del local" onChange={(event) => setText(event.target.value)} />
      </form>
    </FormSheet>
  );
}
