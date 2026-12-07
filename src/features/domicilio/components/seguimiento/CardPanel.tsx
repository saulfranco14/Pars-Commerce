import { CreditCard } from "lucide-react";

import { neighborCard, neighborLabel } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { TrackingSectionProps } from "@/features/domicilio/interfaces/trackingComponents";

/** V13: one card payment for every business and the shipping, with nothing added on top. */
export function CardPanel({ request }: TrackingSectionProps) {
  const payment = request.payment;
  if (!payment) return null;
  const live = request.stops.filter((stop) => stop.status !== "cancelado");

  return (
    <section className={`${neighborCard} grid gap-4 p-4`} aria-label="Pago con tarjeta">
      <div className="grid gap-1">
        <p className={neighborLabel}>Pagas con tarjeta</p>
        <p className="text-5xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(payment.due)}</p>
        <p className="text-sm font-semibold text-foreground">Sin cargos extra</p>
      </div>
      <div className="flex items-center gap-3 rounded-xl bg-border-soft/50 p-3">
        <CreditCard className="h-5 w-5 shrink-0 text-accent" aria-hidden />
        <p className="text-sm">
          <span className="block font-semibold text-foreground">Crédito o débito</span>
          <span className="text-muted-foreground">Pagas en Mercado Pago y regresas aquí.</span>
        </p>
      </div>
      <dl className="grid gap-1.5 text-sm">
        {live.map((stop) => (
          <div key={stop.id} className="flex justify-between gap-3">
            <dt className="truncate text-foreground">{stop.name}</dt>
            <dd className="shrink-0 tabular-nums">{formatPesos(stop.subtotal)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3">
          <dt className="text-foreground">Envío</dt>
          <dd className="shrink-0 tabular-nums">{formatPesos(request.fee)}</dd>
        </div>
        {payment.paid > 0 ? (
          <div className="flex justify-between gap-3 text-muted-foreground">
            <dt>Ya pagado</dt>
            <dd className="shrink-0 tabular-nums">−{formatPesos(payment.paid)}</dd>
          </div>
        ) : null}
      </dl>
      <p className="text-sm text-muted-foreground">Si algo no hay o pesa menos, te devolvemos la diferencia.</p>
    </section>
  );
}
