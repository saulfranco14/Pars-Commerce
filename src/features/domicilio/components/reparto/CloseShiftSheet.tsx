"use client";

import { useState } from "react";

import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborChip } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CloseShiftSheetProps } from "@/features/domicilio/interfaces/courierComponents";

/** R11: the system says what to hand in; a different amount needs a reason. */
export function CloseShiftSheet({ isOpen, onClose, courier }: CloseShiftSheetProps) {
  const shift = courier.home?.shift;
  const [exact, setExact] = useState(true);
  const [other, setOther] = useState("");
  const [reason, setReason] = useState("");
  if (!shift) return null;
  const expected = shift.cashInHand;
  const handedIn = exact ? expected : Number(other.replace(/[^\d.]/g, ""));
  const differs = !exact && Number.isFinite(handedIn) && Math.abs(handedIn - expected) >= 0.01;
  const valid = Number.isFinite(handedIn) && handedIn >= 0 && (!differs || reason.trim().length >= 3);

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Cerrar turno"
      footer={
        <div className={actionPair}>
          <button type="button" onClick={onClose} className={adminActionButtonSecondary}>
            Regresar
          </button>
          <button type="button" disabled={!valid || courier.busy === "corte"} onClick={() => void courier.closeShift(handedIn, differs ? reason.trim() : null)} className={adminActionButtonPrimary}>
            {courier.busy === "corte" ? "Cerrando…" : "Cerrar"}
          </button>
        </div>
      }
    >
      <div className="grid gap-4">
        <dl className="grid gap-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Fondo</dt>
            <dd className="tabular-nums">{formatPesos(shift.float)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Entregas</dt>
            <dd className="tabular-nums">{shift.delivered}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-border-soft pt-2">
            <dt className="font-semibold">Debes entregar</dt>
            <dd className="text-3xl font-bold tracking-tight tabular-nums">{formatPesos(expected)}</dd>
          </div>
        </dl>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={exact} onClick={() => setExact(true)} className={neighborChip(exact)}>
            {formatPesos(expected)}
          </button>
          <button type="button" aria-pressed={!exact} onClick={() => setExact(false)} className={neighborChip(!exact)}>
            Otra cantidad
          </button>
        </div>
        {!exact ? <FormInput label="¿Cuánto entregas?" inputMode="decimal" value={other} onChange={(event) => setOther(event.target.value)} /> : null}
        {differs ? <FormInput label="¿Por qué no cuadra?" value={reason} maxLength={200} onChange={(event) => setReason(event.target.value)} /> : null}
        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}
        <p className="text-sm text-muted-foreground">Tus propinas: {formatPesos(shift.tips)}. Son tuyas.</p>
      </div>
    </FormSheet>
  );
}
