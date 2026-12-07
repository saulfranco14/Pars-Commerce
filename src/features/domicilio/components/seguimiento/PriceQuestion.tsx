"use client";

import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborCard } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { PriceQuestionProps } from "@/features/domicilio/interfaces/trackingComponents";

/** V18: the counter asks more than the neighbor allowed; they say yes or take it out. */
export function PriceQuestion({ request, onAnswer, busy }: PriceQuestionProps) {
  const asked = request.stops.flatMap((stop) => stop.items.filter((item) => item.proposed).map((item) => ({ item, stop })));
  if (!asked.length) return null;
  return (
    <>
      {asked.map(({ item, stop }) => {
        const proposed = item.proposed!;
        const newTotal = request.total - item.total + proposed.total;
        const change = request.cashWith ? request.cashWith - newTotal : null;
        const working = busy === `precio:${item.id}`;
        return (
          <section key={item.id} className={`${neighborCard} grid gap-3 border-accent p-4`} aria-label="¿Lo compramos?">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">¿Lo compramos?</h2>
              <p className="text-sm text-muted-foreground">{item.name} cuesta más de lo que autorizaste.</p>
            </div>
            <dl className="grid gap-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  {item.name} · {stop.name}
                </dt>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Pediste a</dt>
                <dd className="tabular-nums">{formatPesos(item.listed)}</dd>
              </div>
              <div className="flex justify-between font-semibold">
                <dt>Hoy cuesta</dt>
                <dd className="tabular-nums">{formatPesos(proposed.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Tu total sería</dt>
                <dd className="tabular-nums">{formatPesos(newTotal)}</dd>
              </div>
              {change !== null && change >= 0 ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Tu cambio sería</dt>
                  <dd className="tabular-nums">{formatPesos(change)}</dd>
                </div>
              ) : null}
            </dl>
            <p className="text-xs text-muted-foreground">Si no contestas en 5 minutos, seguimos sin {item.name.toLowerCase()}.</p>
            <div className={actionPair}>
              <button type="button" disabled={working} onClick={() => void onAnswer(item.id, false)} className={adminActionButtonSecondary}>
                Quitar
              </button>
              <button type="button" disabled={working} onClick={() => void onAnswer(item.id, true)} className={adminActionButtonPrimary}>
                Comprar
              </button>
            </div>
          </section>
        );
      })}
    </>
  );
}
