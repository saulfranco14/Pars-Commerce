"use client";

import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { MAX_CREDIT } from "@/features/domicilio/constants/delivery";
import { formatPesos } from "@/features/qr/helpers/format";

import type { PaymentsAdminProps } from "@/features/domicilio/interfaces/operationComponents";

/** Credit Tlaco gives a neighbor; it only ever pays shipping. */
export function CreditSheet({ admin }: PaymentsAdminProps) {
  const credit = admin.credit;
  if (!credit) return null;
  const valid = credit.phone.replace(/\D/g, "").length >= 10 && credit.amount > 0 && credit.amount <= MAX_CREDIT && credit.reason.trim().length >= 2;

  return (
    <FormSheet
      isOpen
      onClose={admin.closeCredit}
      title="Dar saldo a favor"
      description={`Sólo paga envíos. Hasta ${formatPesos(MAX_CREDIT)}.`}
      footer={
        <div className={actionPair}>
          <button type="button" onClick={admin.closeCredit} className={adminActionButtonSecondary}>
            Cancelar
          </button>
          <button type="button" disabled={!valid || admin.busy === "saldo"} onClick={() => void admin.sendCredit()} className={adminActionButtonPrimary}>
            {admin.busy === "saldo" ? "Guardando…" : "Dar"}
          </button>
        </div>
      }
    >
      <div className="grid gap-4">
        <FormInput label="Teléfono" inputMode="tel" placeholder="55 1234 5678" value={credit.phone} onChange={(event) => admin.editCredit({ phone: event.target.value })} />
        <FormInput label="¿Cuánto?" inputMode="decimal" placeholder="$30" value={credit.amount ? String(credit.amount) : ""} onChange={(event) => admin.editCredit({ amount: Number(event.target.value.replace(/[^\d.]/g, "")) || 0 })} />
        <FormInput label="¿Por qué?" placeholder="Llegó tarde su pedido" maxLength={120} value={credit.reason} onChange={(event) => admin.editCredit({ reason: event.target.value })} />
        {admin.actionError ? <Notification tone="error" message={admin.actionError} /> : null}
      </div>
    </FormSheet>
  );
}
