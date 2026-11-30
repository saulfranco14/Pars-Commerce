"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";

import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";
import { GiroRadioGroup } from "@/features/growth/components/admin/GiroRadioGroup";

import { TEST_PROSPECT_PLACE } from "@/features/growth/constants/workspace";
import { testProspectName } from "@/features/growth/helpers/testProspect";

import type { TestProspectSheetProps } from "@/features/growth/interfaces/testProspect";

export function TestProspectSheet({
  isOpen,
  busy,
  error,
  onClose,
  onSubmit,
}: TestProspectSheetProps) {
  const [giro, setGiro] = useState("taqueria");

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Prueba de prospecto"
      description="Abre la página que recibe un prospecto, con un negocio de mentira. No cuenta en tus números ni manda alertas."
      icon={FlaskConical}
      dismissible={!busy}
      footer={
        <button
          type="button"
          disabled={busy}
          onClick={() => onSubmit(giro)}
          className={`${adminActionButtonPrimary} w-full`}
        >
          {busy ? "Abriendo…" : "Abrir"}
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? <Notification tone="error" message={error} /> : null}
        <GiroRadioGroup value={giro} onChange={setGiro} />
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">
            «{testProspectName(giro)}»
          </span>{" "}
          en {TEST_PROSPECT_PLACE.municipio}. Se ve igual que la de un
          prospecto, pero no cuenta en tus números ni manda alertas. Empieza de
          cero cada vez: lo que cambiaste en la prueba anterior se borra.
        </p>
      </div>
    </FormSheet>
  );
}
