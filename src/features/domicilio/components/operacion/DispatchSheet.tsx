"use client";

import { useState } from "react";
import { Phone } from "lucide-react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonDanger, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { VEHICLE_LABEL } from "@/features/domicilio/constants/delivery";
import { REJECTION_LABEL } from "@/features/domicilio/helpers/dispatch";
import { neighborCard } from "@/features/domicilio/constants/neighborClasses";
import { namesList } from "@/features/domicilio/helpers/trackingCopy";
import { formatPesos } from "@/features/qr/helpers/format";

import type { DispatchSheetProps } from "@/features/domicilio/interfaces/operationComponents";

const PAYMENT: Record<string, string> = { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta" };
const PAYMENT_STATUS: Record<string, string> = { pendiente: "todavía no paga", en_revision: "comprobante por revisar en Pagos", pagado: "pagado" };

/** T01 detail: who ordered, confirm, «¿Quién va?» with the suggested person first, and cancel. */
export function DispatchSheet({ dispatch }: DispatchSheetProps) {
  const request = dispatch.open;
  const [cancelling, setCancelling] = useState(false);
  if (!request) return null;
  const canAssign = ["confirmado", "comprando"].includes(request.status) && request.mode === "domicilio";
  const busy = dispatch.busy !== null;
  const unpaid = request.paymentMethod !== "efectivo" && request.paymentStatus !== "pagado";

  const footer =
    request.status === "por_confirmar" ? (
      <div className={actionPair}>
        <button type="button" onClick={() => setCancelling(true)} className={adminActionButtonDanger}>
          Cancelar
        </button>
        <button type="button" disabled={busy || unpaid} onClick={() => void dispatch.act({ action: "confirmar" })} className={adminActionButtonPrimary}>
          Confirmar
        </button>
      </div>
    ) : request.status === "no_entregado" ? (
      <div className={actionPair}>
        <button type="button" onClick={() => setCancelling(true)} className={adminActionButtonDanger}>
          Cancelar
        </button>
        <button type="button" disabled={busy} onClick={() => void dispatch.act({ action: "reintentar" })} className={adminActionButtonPrimary}>
          Reintentar
        </button>
      </div>
    ) : canAssign ? (
      <div className={actionPair}>
        <button type="button" onClick={() => setCancelling(true)} className={adminActionButtonDanger}>
          Cancelar
        </button>
        <button type="button" disabled={busy || !dispatch.courierId} onClick={() => dispatch.courierId && void dispatch.act({ action: "asignar", courierId: dispatch.courierId })} className={adminActionButtonPrimary}>
          Asignar
        </button>
      </div>
    ) : (
      <button type="button" onClick={() => setCancelling(true)} className={`${adminActionButtonDanger} w-full`}>
        Cancelar
      </button>
    );

  return (
    <>
      <FormSheet isOpen onClose={dispatch.close} title={`Pedido ${request.number}`} description={request.zoneName} footer={footer}>
        <div className="grid gap-4">
          {dispatch.actionError ? <Notification tone="error" message={dispatch.actionError} /> : null}
          <div className={`${neighborCard} grid gap-2 p-4`}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{request.contactName}</span>
              <span className="text-3xl font-bold tracking-tight tabular-nums">{formatPesos(request.total)}</span>
            </p>
            <p className="text-sm text-muted-foreground">{namesList(request.stops.map((stop) => stop.name))}</p>
            {request.address ? <p className="text-sm text-foreground">{request.address}</p> : <p className="text-sm text-foreground">Yo paso: recoge en cada negocio</p>}
            <p className="text-sm text-foreground">
              {PAYMENT[request.paymentMethod]}
              {request.cashWith ? `, paga con ${formatPesos(request.cashWith)}` : ""}
              {request.paymentMethod !== "efectivo" ? `, ${PAYMENT_STATUS[request.paymentStatus] ?? request.paymentStatus}` : ""}
            </p>
            <a href={`tel:+52${request.contactPhone.replace(/\D/g, "")}`} className={`${adminActionButtonSecondary} w-full sm:w-auto`}>
              <Phone className="h-4 w-4" aria-hidden />
              Llamar
            </a>
            {request.status === "por_confirmar" ? <p className="text-xs text-muted-foreground">Primer pedido de este teléfono: confírmalo por llamada. Los que ya pidieron pasan directo.</p> : null}
          </div>

          {canAssign ? (
            <fieldset className="grid gap-2" role="radiogroup">
              <legend className="mb-2 text-sm font-bold text-foreground">{request.courierName ? "¿Lo cambias?" : "¿Quién va?"}</legend>
              {request.courierName ? (
                <p className="text-sm text-foreground">
                  Lo lleva <span className="font-semibold">{request.courierName}</span>
                  {request.accepted ? "." : ", todavía no acepta."}
                </p>
              ) : null}
              {dispatch.suggestionsLoading ? <p className="text-sm text-muted-foreground">Buscando…</p> : null}
              {!dispatch.suggestionsLoading && dispatch.suggestions.length === 0 ? (
                <p className="text-sm text-muted-foreground">{request.courierName ? "Nadie más en turno en esta zona." : "Nadie en turno en esta zona."}</p>
              ) : null}
              {dispatch.suggestions.map((row, index) => {
                const on = dispatch.courierId === row.courierId;
                const blocked = row.reason !== null;
                return (
                  <button
                    key={row.courierId}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={blocked}
                    onClick={() => dispatch.setCourierId(row.courierId)}
                    className={`flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-accent bg-accent/5" : "border-border bg-surface"}`}
                  >
                    <span className="grid min-w-0 flex-1">
                      <span className="font-semibold">{row.name}</span>
                      <span className="text-sm text-muted-foreground">{blocked ? REJECTION_LABEL[row.reason!] : `${row.minutes} min, ${VEHICLE_LABEL[row.vehicle]}${row.knowsArea ? ", conoce la colonia" : ""}`}</span>
                    </span>
                    {index === 0 && !blocked ? <span className="text-xs font-bold text-accent">Sugerido</span> : null}
                  </button>
                );
              })}
            </fieldset>
          ) : null}
        </div>
      </FormSheet>
      <ConfirmDialog
        isOpen={cancelling}
        onClose={() => setCancelling(false)}
        onConfirm={async () => {
          const done = await dispatch.act({ action: "cancelar", reason: "Lo canceló Tlaco", goods: "absorber" });
          if (done) setCancelling(false);
        }}
        title={`¿Cancelar el pedido ${request.number}?`}
        description="Se avisa al vecino. Si ya se compró algo, Tlaco absorbe esa compra."
        confirmLabel="Cancelar"
        cancelLabel="Regresar"
        variant="danger"
        loading={dispatch.busy === "cancelar"}
      />
    </>
  );
}
