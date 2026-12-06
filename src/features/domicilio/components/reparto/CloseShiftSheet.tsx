"use client";

import { useCloseShift } from "@/features/domicilio/hooks/useCloseShift";
import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { CUT_REASONS } from "@/features/domicilio/constants/delivery";
import { neighborChip, neighborLabel } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CloseShiftSheetProps } from "@/features/domicilio/interfaces/courierComponents";

/** R11 and G72: the system says what to hand in; a different amount says what happened. */
export function CloseShiftSheet({ isOpen, onClose, courier }: CloseShiftSheetProps) {
  const shift = courier.home?.shift;
  const close = useCloseShift(shift?.cashInHand ?? 0);
  if (!shift) return null;
  const expected = shift.cashInHand;

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title={close.differs ? "No cuadra" : "Cerrar turno"}
      footer={
        <div className={actionPair}>
          <button type="button" onClick={onClose} className={adminActionButtonSecondary}>
            Regresar
          </button>
          <button type="button" disabled={!close.valid || courier.busy === "corte"} onClick={() => void courier.closeShift(close.handedIn, close.reason)} className={adminActionButtonPrimary}>
            {courier.busy === "corte" ? "Enviando…" : close.differs ? "Enviar" : "Cerrar"}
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
          {close.differs ? (
            <>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Entregas</dt>
                <dd className="tabular-nums">{formatPesos(close.handedIn)}</dd>
              </div>
              <div className="flex justify-between font-semibold text-red-700">
                <dt>{close.gap < 0 ? "Falta" : "Sobra"}</dt>
                <dd className="tabular-nums">{formatPesos(Math.abs(close.gap))}</dd>
              </div>
            </>
          ) : null}
        </dl>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={close.exact} onClick={() => close.setExact(true)} className={neighborChip(close.exact)}>
            {formatPesos(expected)}
          </button>
          <button type="button" aria-pressed={!close.exact} onClick={() => close.setExact(false)} className={neighborChip(!close.exact)}>
            Otra cantidad
          </button>
        </div>
        {!close.exact ? <FormInput label="¿Cuánto entregas?" inputMode="decimal" value={close.other} onChange={(event) => close.setOther(event.target.value)} /> : null}
        {close.differs ? (
          <>
            <fieldset className="grid gap-2">
              <legend className={`${neighborLabel} mb-2`}>¿Qué pasó?</legend>
              <div className="grid grid-cols-2 gap-2">
                {CUT_REASONS.map((item) => (
                  <button key={item} type="button" aria-pressed={close.why === item} onClick={() => close.setWhy(item)} className={neighborChip(close.why === item)}>
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>
            <FormInput label="¿En qué pedido? (opcional)" inputMode="numeric" placeholder="318" value={close.order} maxLength={8} onChange={(event) => close.setOrder(event.target.value)} />
            <p className="text-sm text-muted-foreground">Lo revisamos contigo. No se descuenta de tus propinas.</p>
          </>
        ) : null}
        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}
        <p className="text-sm text-muted-foreground">Tus propinas: {formatPesos(shift.tips)}. Son tuyas.</p>
      </div>
    </FormSheet>
  );
}
