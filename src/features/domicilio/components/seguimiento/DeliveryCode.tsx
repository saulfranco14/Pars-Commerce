import { ShieldCheck } from "lucide-react";

import { neighborCard } from "@/features/domicilio/constants/neighborClasses";
import { namesList } from "@/features/domicilio/helpers/trackingCopy";

import type { TrackingSectionProps } from "@/features/domicilio/interfaces/trackingComponents";

/** V17: the four digits that close the delivery, and the seals to check before paying. */
export function DeliveryCode({ request }: TrackingSectionProps) {
  if (!request.code) return null;
  const seals = request.stops.flatMap((stop) => stop.seals);
  const unsealed = request.stops.filter((stop) => stop.unsealed).map((stop) => stop.name);
  return (
    <section className={`${neighborCard} grid gap-3 p-4 text-center`} aria-label="Código de entrega">
      <h2 className="text-sm font-semibold text-muted-foreground">Dale este código al recibir</h2>
      <p className="flex justify-center gap-2" aria-label={request.code.split("").join(" ")}>
        {request.code.split("").map((digit, index) => (
          <span key={index} className="flex h-16 w-12 items-center justify-center rounded-xl bg-accent/10 text-4xl font-bold tabular-nums text-accent">
            {digit}
          </span>
        ))}
      </p>
      {seals.length ? (
        <p className="flex items-start gap-2 text-left text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
          <span>
            Antes, revisa que cada bolsa traiga su sello entero: {namesList(seals)}. Si uno está roto, esa bolsa no la pagas.
          </span>
        </p>
      ) : null}
      {unsealed.length ? <p className="text-left text-sm text-muted-foreground">La bolsa de {namesList(unsealed)} va sin sello: revísala al recibir.</p> : null}
    </section>
  );
}
