"use client";

import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { TRANSFER_ISSUES } from "@/features/domicilio/constants/delivery";
import { neighborChip, neighborLabel } from "@/features/domicilio/constants/neighborClasses";
import { transferIssueMessage } from "@/features/domicilio/helpers/trackingCopy";
import { formatPesos } from "@/features/qr/helpers/format";

import type { PaymentNextStep } from "@/features/domicilio/interfaces/payments";
import type { PaymentsAdminProps } from "@/features/domicilio/interfaces/operationComponents";

const NEXT_STEPS: Array<{ key: PaymentNextStep; label: string }> = [
  { key: "transferir", label: "Que mande la diferencia" },
  { key: "efectivo", label: "Que pague la diferencia en efectivo" },
  { key: "cancelar", label: "Cancelar y devolver" },
];

/** G82: what is wrong, what did arrive, and the way out the neighbor gets. */
export function RejectTransferSheet({ admin }: PaymentsAdminProps) {
  const draft = admin.reject;
  if (!draft) return null;
  const payment = draft.payment;
  const received = admin.rejectReceived;
  const due = Math.max(0, Math.round((payment.amount - received) * 100) / 100);
  const preview = draft.issue && draft.next ? transferIssueMessage({ reason: draft.issue, received, next: draft.next, due }) : null;

  return (
    <FormSheet
      isOpen
      onClose={admin.closeReject}
      title="Rechazar transferencia"
      description={`Pedido ${payment.number} · ${payment.contactName}`}
      footer={
        <div className={actionPair}>
          <button type="button" onClick={admin.closeReject} className={adminActionButtonSecondary}>
            Regresar
          </button>
          <button type="button" disabled={!admin.rejectValid || admin.busy === "rechazar"} onClick={() => void admin.sendReject()} className={adminActionButtonPrimary}>
            {admin.busy === "rechazar" ? "Enviando…" : "Enviar"}
          </button>
        </div>
      }
    >
      <div className="grid gap-5">
        <fieldset className="grid gap-2">
          <legend className={`${neighborLabel} mb-2`}>¿Qué está mal?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {TRANSFER_ISSUES.map((issue) => (
              <button key={issue} type="button" aria-pressed={draft.issue === issue} onClick={() => admin.editReject({ issue })} className={neighborChip(draft.issue === issue)}>
                {issue}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 items-end gap-3">
          <FormInput label="Recibimos" inputMode="decimal" placeholder="$0" value={draft.received} onChange={(event) => admin.editReject({ received: event.target.value })} />
          <div className="grid min-h-11 content-center gap-0.5">
            <span className="text-xs text-muted-foreground">Debía ser</span>
            <span className="text-lg font-bold tabular-nums">{formatPesos(payment.amount)}</span>
          </div>
        </div>

        <fieldset className="grid gap-2">
          <legend className={`${neighborLabel} mb-2`}>Dale opciones</legend>
          <div className="grid gap-2">
            {NEXT_STEPS.map((step) => {
              const off = step.key === "efectivo" && received === 0;
              return (
                <button key={step.key} type="button" disabled={off} aria-pressed={draft.next === step.key} onClick={() => admin.editReject({ next: step.key })} className={`${neighborChip(draft.next === step.key)} disabled:cursor-not-allowed disabled:opacity-50`}>
                  {step.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {preview ? (
          <div className="grid gap-1 rounded-xl bg-border-soft/50 p-3">
            <span className="text-xs font-semibold text-muted-foreground">Le aparece en su pedido</span>
            <p className="text-sm text-foreground">{preview}</p>
          </div>
        ) : null}
        {admin.actionError ? <Notification tone="error" message={admin.actionError} /> : null}
      </div>
    </FormSheet>
  );
}
