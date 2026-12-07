"use client";

import { PackageCheck, PhoneCall } from "lucide-react";

import { useCancelSheet } from "@/features/domicilio/hooks/useCancelSheet";
import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { ChoiceCard } from "@/features/domicilio/components/comun/ChoiceCard";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonDanger, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";


import { CANCEL_REASONS } from "@/features/domicilio/constants/delivery";
import { neighborCard, neighborChip, neighborLabel } from "@/features/domicilio/constants/neighborClasses";
import { namesList } from "@/features/domicilio/helpers/trackingCopy";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CancelSheetProps } from "@/features/domicilio/interfaces/trackingComponents";

const FORM_ID = "cancelar-pedido";

/** G50 before anything was bought; G51 once a business was paid. */
export function CancelSheet({ isOpen, onClose, token, request, onDone }: CancelSheetProps) {
  const sheet = useCancelSheet(token, onDone);
  const bought = request.boughtTotal > 0;
  const errors = sheet.form.formState.errors;

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Cancelar pedido"
      footer={
        <div className={actionPair}>
          <button type="button" onClick={onClose} className={adminActionButtonSecondary}>
            Regresar
          </button>
          <button type="submit" form={FORM_ID} disabled={sheet.sending} className={adminActionButtonDanger}>
            {sheet.sending ? "Cancelando…" : "Cancelar"}
          </button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={sheet.submit} noValidate className="grid gap-4">
        <div className={`${neighborCard} flex items-center gap-3 p-3`}>
          <span className="grid min-w-0 flex-1">
            <span className="font-semibold text-foreground">Pedido {request.number}</span>
            <span className="truncate text-sm text-muted-foreground">{namesList(request.stops.map((stop) => stop.name))}</span>
          </span>
          <span className="font-bold tabular-nums">{formatPesos(request.total)}</span>
        </div>

        {bought ? (
          <>
            <ul className="grid gap-2">
              {request.stops.map((stop) => (
                <li key={stop.id} className="flex items-center gap-3 text-sm">
                  <BusinessLogo name={stop.name} logoUrl={stop.logoUrl} color={stop.color} className="h-8 w-8 text-[9px]" />
                  <span className="flex-1 truncate font-semibold">{stop.name}</span>
                  <span className={stop.status === "comprado" ? "font-semibold text-foreground" : "text-muted-foreground"}>{stop.status === "comprado" ? `Ya comprado ${formatPesos(stop.subtotal)}` : "Se cancela"}</span>
                </li>
              ))}
            </ul>
            <fieldset className="grid gap-2" role="radiogroup">
              <legend className={`${neighborLabel} mb-2`}>¿Qué hacemos con lo comprado?</legend>
              <ChoiceCard icon={PackageCheck} title="Tráiganmelo" description={`Pagas ${formatPesos(request.boughtTotal)} al recibir`} selected={sheet.keepBought} onSelect={() => sheet.setKeepBought(true)} />
              <ChoiceCard icon={PhoneCall} title="Necesito hablar con alguien" description="Te llamamos en 5 minutos" selected={!sheet.keepBought} onSelect={() => sheet.setKeepBought(false)} />
            </fieldset>
          </>
        ) : (
          <Notification tone="info" message="Todavía no compramos nada. No pagas nada." />
        )}

        <fieldset className="grid gap-2" role="radiogroup">
          <legend className={`${neighborLabel} mb-2`}>¿Por qué lo cancelas?</legend>
          {CANCEL_REASONS.map((reason) => (
            <button key={reason} type="button" role="radio" aria-checked={sheet.reason === reason} onClick={() => sheet.pickReason(reason)} className={`${neighborChip(sheet.reason === reason)} justify-start text-left`}>
              {reason}
            </button>
          ))}
          {errors.reason ? <p className="text-xs font-semibold text-red-600">{errors.reason.message}</p> : null}
        </fieldset>

        <label className="grid gap-1.5">
          <span className={neighborLabel}>¿Algo que debamos saber? (opcional)</span>
          <textarea rows={2} maxLength={500} className="rounded-2xl border-2 border-border bg-surface px-4 py-3 text-sm focus:border-accent focus:outline-none" {...sheet.form.register("note")} />
        </label>

        {sheet.error ? <Notification tone="error" message={sheet.error} /> : null}
      </form>
    </FormSheet>
  );
}
