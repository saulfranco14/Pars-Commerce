"use client";

import { useState } from "react";

import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";

import { MAX_TIP, TIP_PRESETS } from "@/features/domicilio/constants/delivery";
import { bigPrimary, neighborCard, neighborChip, neighborLabel, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { changeOf } from "@/features/domicilio/helpers/checkoutMath";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CourierScreenProps } from "@/features/domicilio/interfaces/courierComponents";

/** R10: what to collect, the change to give, and the tip, which is the courier's alone. */
export function CollectScreen({ courier }: CourierScreenProps) {
  const collecting = courier.collecting!;
  const { request, collect, giveBack } = collecting;
  const [tip, setTip] = useState<number>(request.tip);
  const [other, setOther] = useState<string | null>(null);
  const tipValue = other !== null ? Number(other.replace(/[^\d.]/g, "")) || 0 : tip;
  const change = request.paymentMethod === "efectivo" ? changeOf(request.cashWith, collect) : 0;
  const title = collect > 0 ? `Cobra a ${request.firstName}` : giveBack > 0 ? `Devuélvele a ${request.firstName}` : `${request.firstName} ya pagó`;

  return (
    <>
      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}

        <section className={`${neighborCard} grid gap-3 p-4`}>
          <p className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">{collect > 0 ? "Cobra" : giveBack > 0 ? "Devuélvele" : "Ya pagó"}</span>
            <span className="text-5xl font-bold tracking-tight tabular-nums">{formatPesos(collect > 0 ? collect : giveBack > 0 ? giveBack : request.prepaid)}</span>
          </p>
          {request.prepaid > 0 && (collect > 0 || giveBack > 0) ? (
            <p className="text-sm text-muted-foreground">
              Pagó {formatPesos(request.prepaid)} antes y lo comprado costó {formatPesos(request.total)}. {giveBack > 0 ? "Sale de tu fondo." : "Entra a tu corte."}
            </p>
          ) : null}
          {change > 0 ? (
            <p className="flex items-baseline justify-between border-t border-border-soft pt-3">
              <span className="text-sm text-muted-foreground">Te paga con {formatPesos(request.cashWith ?? 0)}, dale de cambio</span>
              <span className="text-3xl font-bold tracking-tight tabular-nums">{formatPesos(change)}</span>
            </p>
          ) : null}
        </section>

        <fieldset className="grid gap-2">
          <legend className={`${neighborLabel} mb-2`}>¿Te dejó propina?</legend>
          <div className="grid grid-cols-4 gap-2">
            <button type="button" aria-pressed={other === null && tip === 0} onClick={() => { setOther(null); setTip(0); }} className={neighborChip(other === null && tip === 0)}>
              No
            </button>
            {TIP_PRESETS.slice(0, 2).map((preset) => (
              <button key={preset} type="button" aria-pressed={other === null && tip === preset} onClick={() => { setOther(null); setTip(preset); }} className={neighborChip(other === null && tip === preset)}>
                {formatPesos(preset)}
              </button>
            ))}
            <button type="button" aria-pressed={other !== null} onClick={() => setOther("")} className={neighborChip(other !== null)}>
              Otra
            </button>
          </div>
          {other !== null ? <FormInput label="¿Cuánto?" inputMode="decimal" value={other} onChange={(event) => setOther(event.target.value)} /> : null}
          <p className="text-sm text-muted-foreground">Es tuya. No entra en tu corte.</p>
        </fieldset>
      </main>
      <StickyFooter>
        <button type="button" disabled={courier.busy !== null || tipValue < 0 || tipValue > MAX_TIP} onClick={() => void courier.finishCollect(tipValue)} className={bigPrimary}>
          {giveBack > 0 && collect === 0 ? "Devuelto" : "Cobrado"}
        </button>
      </StickyFooter>
    </>
  );
}
