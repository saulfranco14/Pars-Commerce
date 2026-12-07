"use client";

import { Bike, ClipboardList, PackageCheck, Users } from "lucide-react";

import { useDispatch } from "@/features/domicilio/hooks/useDispatch";
import { RepartoTabs } from "@/features/domicilio/components/RepartoTabs";
import { DispatchSheet } from "@/features/domicilio/components/operacion/DispatchSheet";
import { EmptyState } from "@/components/admin/EmptyState";
import { MetricsStrip } from "@/components/admin/MetricsStrip";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";

import { neighborChip } from "@/features/domicilio/constants/neighborClasses";
import { clockLabel } from "@/features/domicilio/helpers/deliveryTime";
import { namesList } from "@/features/domicilio/helpers/trackingCopy";
import { formatPesos } from "@/features/qr/helpers/format";

import type { BoardRequest } from "@/features/domicilio/interfaces/courierAdmin";

const COLUMNS: Array<{ key: string; label: string; statuses: BoardRequest["status"][] }> = [
  { key: "confirmar", label: "Por confirmar", statuses: ["por_confirmar"] },
  { key: "asignar", label: "Sin repartidor", statuses: ["confirmado"] },
  { key: "comprando", label: "Comprando", statuses: ["comprando"] },
  { key: "camino", label: "En camino", statuses: ["en_camino"] },
  { key: "puerta", label: "Nadie abrió", statuses: ["no_entregado"] },
];

function cardLine(request: BoardRequest): string {
  if (request.mode === "recoger") return "Yo paso";
  if (request.courierName) return `${request.courierName.split(" ")[0]}${request.accepted ? "" : ", sin aceptar"}`;
  if (request.scheduledFor) return `Programado ${clockLabel(request.scheduledFor)}`;
  return "Sin repartidor";
}

/** T01: requests live by stage. Tap one to confirm, assign the suggested person or cancel. */
export function DispatchView() {
  const dispatch = useDispatch();
  const board = dispatch.board;

  return (
    <div className="grid gap-6">
      <RepartoTabs />
      <PageHeader eyebrow="A domicilio" title="Pedidos" description="En vivo. Toca un pedido para confirmarlo, asignarlo o cancelarlo." />
      {dispatch.error ? <Notification tone="error" message={dispatch.error} /> : null}
      {dispatch.isLoading ? <LoadingBlock variant="skeleton" /> : null}

      {board ? (
        <>
          <MetricsStrip
            metrics={[
              { label: "En curso", value: board.requests.length, icon: ClipboardList, tone: "accent" },
              { label: "Entregados hoy", value: board.deliveredToday, icon: PackageCheck, tone: "emerald" },
              { label: "En turno", value: board.onShift, icon: Users },
            ]}
          />
          {board.zones.length > 1 ? (
            <div className="flex gap-2 overflow-x-auto" role="radiogroup" aria-label="Zona">
              <button type="button" role="radio" aria-checked={dispatch.zoneId === null} onClick={() => dispatch.setZoneId(null)} className={neighborChip(dispatch.zoneId === null)}>
                Todas
              </button>
              {board.zones.map((zone) => (
                <button key={zone.id} type="button" role="radio" aria-checked={dispatch.zoneId === zone.id} onClick={() => dispatch.setZoneId(zone.id)} className={`${neighborChip(dispatch.zoneId === zone.id)} shrink-0`}>
                  {zone.name}
                </button>
              ))}
            </div>
          ) : null}

          {dispatch.requests.length === 0 ? <EmptyState icon={Bike} title="Sin pedidos en curso" description="Aquí aparecen en cuanto un vecino pide." /> : null}

          <div className="grid gap-5 lg:grid-cols-3 xl:grid-cols-5">
            {COLUMNS.map((column) => {
              const rows = dispatch.requests.filter((request) => column.statuses.includes(request.status));
              if (!rows.length) return null;
              return (
                <section key={column.key} className="grid content-start gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    {column.label}
                    <span className="rounded-full bg-border-soft px-2 text-xs tabular-nums text-muted-foreground">{rows.length}</span>
                  </h2>
                  {rows.map((request) => (
                    <button key={request.id} type="button" onClick={() => dispatch.openRequest(request.id)} className="grid cursor-pointer gap-1.5 rounded-2xl border border-border bg-surface p-3 text-left transition-colors hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold text-foreground">{request.contactName}</span>
                        <span className="font-bold tabular-nums">{formatPesos(request.total)}</span>
                      </span>
                      <span className="truncate text-sm text-muted-foreground">{namesList(request.stops.map((stop) => stop.name))}</span>
                      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        Pedido {request.number} · {cardLine(request)}
                        {request.firstOrder ? <StatusBadge tone="warning" label="Primer pedido" compact /> : null}
                      </span>
                    </button>
                  ))}
                </section>
              );
            })}
          </div>
        </>
      ) : null}

      <DispatchSheet dispatch={dispatch} />
    </div>
  );
}
