"use client";

import { Check, MapPin, Navigation } from "lucide-react";

import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { doorMoney, mapsLink } from "@/features/domicilio/helpers/courierStop";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CourierRequest, CourierStop } from "@/features/domicilio/interfaces/courier";
import type { CourierStopProps } from "@/features/domicilio/interfaces/courierComponents";

/** What changes hands at the door, so the courier knows before ringing. */
function doorLabel(request: CourierRequest): string {
  const { collect, giveBack } = doorMoney(request);
  if (collect > 0) return `Cobra ${formatPesos(collect)}`;
  if (giveBack > 0) return `Devuelve ${formatPesos(giveBack)}`;
  return "Pagado";
}

function stopState(stop: CourierStop): string {
  if (stop.status === "comprado") return `Pagado ${formatPesos(stop.paidAmount ?? stop.estimate)}`;
  if (stop.status === "sin_producto") return "No tenía";
  if (stop.status === "cancelado") return "Cancelado";
  if (stop.readyAt) return "Ya lo tiene listo";
  if (stop.answeredAt) return "Lo está preparando";
  if (stop.level === "acompanado") return "Llegas y lo pides";
  return "Le avisamos";
}

/** R06 / R12: the stops in order, where to go now, and «Llegué». */
export function RouteScreen({ courier, request, stop }: CourierStopProps) {
  const stops = [...request.stops].sort((a, b) => a.position - b.position);
  const hot = stops.find((item) => item.servedHot && item.id !== stops[0].id);

  return (
    <>
      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <div className="grid gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Ve con {stop.name}</h1>
          <p className="text-sm text-muted-foreground">
            {stop.address}
            {stop.reference ? ` · ${stop.reference}` : ""}
          </p>
        </div>
        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}

        <ol className={`${neighborCard} divide-y divide-border-soft`}>
          {stops.map((item, index) => {
            const done = item.status === "comprado" || item.status === "sin_producto" || item.status === "cancelado";
            const now = item.id === stop.id;
            return (
              <li key={item.id} className={`flex items-center gap-3 px-4 py-3 ${now ? "bg-accent/5" : ""}`} aria-current={now ? "step" : undefined}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-emerald-100 text-emerald-700" : now ? "bg-accent text-accent-foreground" : "bg-border-soft text-muted-foreground"}`}>
                  {done ? <Check className="h-4 w-4" aria-hidden /> : index + 1}
                </span>
                <BusinessLogo name={item.name} logoUrl={item.logoUrl} color={item.color} className="h-8 w-8 text-[9px]" />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate text-sm font-semibold">{item.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{stopState(item)}</span>
                </span>
                <span className="text-sm tabular-nums">{formatPesos(item.estimate)}</span>
              </li>
            );
          })}
          <li className="flex items-center gap-3 px-4 py-3">
            <MapPin className="h-6 w-6 shrink-0 text-accent" aria-hidden />
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-sm font-semibold">{request.firstName}</span>
              <span className="truncate text-xs text-muted-foreground">{request.address}</span>
            </span>
            <span className="text-right text-sm tabular-nums">{doorLabel(request)}</span>
          </li>
        </ol>
        {hot ? <p className="text-sm text-muted-foreground">{hot.name} va al final para que llegue caliente.</p> : null}
      </main>
      <StickyFooter>
        <div className={actionPair}>
          <a href={mapsLink(stop)} target="_blank" rel="noreferrer" className={adminActionButtonSecondary}>
            <Navigation className="h-4 w-4" aria-hidden />
            Ruta
          </a>
          <button type="button" disabled={courier.busy !== null} onClick={() => void courier.act(request.id, { action: "llegue", stopId: stop.id })} className={adminActionButtonPrimary}>
            Llegué
          </button>
        </div>
      </StickyFooter>
    </>
  );
}
