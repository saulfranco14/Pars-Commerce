"use client";

import { MapPin, Route, Store } from "lucide-react";

import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { cashNeeded } from "@/features/domicilio/helpers/courierStop";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CourierRequestProps } from "@/features/domicilio/interfaces/courierComponents";

/** R05 and R17: a new request, with whether the cash float covers it. No penalty for saying no. */
export function NewRequest({ courier, request }: CourierRequestProps) {
  const cash = courier.home?.shift?.cashInHand ?? 0;
  const needed = cashNeeded(request);
  const short = needed > cash;
  const stops = [...request.stops].sort((a, b) => a.position - b.position);

  return (
    <>
      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <div className="grid gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Pedido nuevo</h1>
          <p className="text-sm text-muted-foreground">Si no puedes, se lo damos a alguien más. No pasa nada.</p>
        </div>
        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}

        <dl className="grid grid-cols-3 gap-2 text-center">
          <div className={`${neighborCard} grid gap-1 p-3`}>
            <Store className="mx-auto h-5 w-5 text-accent" aria-hidden />
            <dd className="text-lg font-bold">{stops.length}</dd>
            <dt className="text-xs text-muted-foreground">{stops.length === 1 ? "negocio" : "negocios"}</dt>
          </div>
          <div className={`${neighborCard} grid gap-1 p-3`}>
            <Route className="mx-auto h-5 w-5 text-accent" aria-hidden />
            <dd className="text-lg font-bold">{(request.routeMetres / 1000).toFixed(1)} km</dd>
            <dt className="text-xs text-muted-foreground">en total</dt>
          </div>
          <div className={`${neighborCard} grid gap-1 p-3`}>
            <MapPin className="mx-auto h-5 w-5 text-accent" aria-hidden />
            <dd className="text-lg font-bold tabular-nums">{formatPesos(needed)}</dd>
            <dt className="text-xs text-muted-foreground">a pagar</dt>
          </div>
        </dl>

        <ol className={`${neighborCard} divide-y divide-border-soft`}>
          {stops.map((stop, index) => (
            <li key={stop.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-5 text-center text-sm font-bold text-muted-foreground">{index + 1}</span>
              <BusinessLogo name={stop.name} logoUrl={stop.logoUrl} color={stop.color} className="h-8 w-8 text-[9px]" />
              <span className="flex-1 truncate text-sm font-semibold">{stop.name}</span>
              <span className="text-sm tabular-nums">{formatPesos(stop.estimate)}</span>
            </li>
          ))}
          <li className="flex items-center gap-3 px-4 py-3">
            <MapPin className="h-5 w-5 text-accent" aria-hidden />
            <span className="flex-1 truncate text-sm">Entregas en {request.address ?? "la puerta del vecino"}</span>
          </li>
        </ol>

        <Notification tone={short ? "warning" : "success"} message={short ? `Te faltan ${formatPesos(needed - cash)}: traes ${formatPesos(cash)}. Pide fondo para recibir pedidos grandes.` : `Tu fondo alcanza: traes ${formatPesos(cash)}.`} />
      </main>
      <StickyFooter>
        <div className={actionPair}>
          <button type="button" disabled={courier.busy !== null} onClick={() => void courier.act(request.id, { action: "rechazar" })} className={adminActionButtonSecondary}>
            Rechazar
          </button>
          <button type="button" disabled={courier.busy !== null || short} onClick={() => void courier.act(request.id, { action: "aceptar" })} className={adminActionButtonPrimary}>
            Aceptar
          </button>
        </div>
      </StickyFooter>
    </>
  );
}
