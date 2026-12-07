"use client";

import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { cutState } from "@/features/domicilio/helpers/cutRows";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CutsAdminProps } from "@/features/domicilio/interfaces/operationComponents";

/** A cash-up that does not add up is talked through with the courier, then marked as reviewed. */
export function CutReviewSheet({ admin }: CutsAdminProps) {
  const cut = admin.reviewing;
  if (!cut) return null;

  return (
    <FormSheet
      isOpen
      onClose={admin.closeReview}
      title={`Corte de ${cut.courierName}`}
      description={cutState(cut).label}
      footer={
        <div className={actionPair}>
          <button type="button" onClick={admin.closeReview} className={adminActionButtonSecondary}>
            Regresar
          </button>
          <button type="button" disabled={admin.busy === "revisar"} onClick={() => void admin.sendReview()} className={adminActionButtonPrimary}>
            {admin.busy === "revisar" ? "Guardando…" : "Revisado"}
          </button>
        </div>
      }
    >
      <div className="grid gap-4">
        <dl className="grid gap-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Debía entregar</dt>
            <dd className="tabular-nums">{formatPesos(cut.expected)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Entregó</dt>
            <dd className="tabular-nums">{formatPesos(cut.handedIn ?? 0)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Dice que</dt>
            <dd className="text-right font-semibold">{cut.reason ?? "Sin motivo"}</dd>
          </div>
        </dl>
        <FormInput label="Nota (opcional)" placeholder="Lo hablamos; fue un cambio mal dado" maxLength={200} value={admin.note} onChange={(event) => admin.setNote(event.target.value)} />
        <p className="text-sm text-muted-foreground">No se descuenta de sus propinas.</p>
        {admin.actionError ? <Notification tone="error" message={admin.actionError} /> : null}
      </div>
    </FormSheet>
  );
}
