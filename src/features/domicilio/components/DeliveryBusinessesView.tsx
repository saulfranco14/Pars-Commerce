"use client";

import Link from "next/link";
import { ChevronRight, Hexagon, Plus } from "lucide-react";

import { useDeliveryBusinesses } from "@/features/domicilio/hooks/useDeliveryBusinesses";
import { RepartoTabs } from "@/features/domicilio/components/RepartoTabs";
import { pageHeaderCta } from "@/components/admin/actionButtonClasses";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";

import { LEVEL_LABEL, STATUS_LABEL, giroLabel } from "@/features/domicilio/constants/deliveryGiros";
import { BUSINESSES_PATH, businessPath } from "@/features/domicilio/constants/routes";
import { visitCard } from "@/features/domicilio/constants/visitClasses";

/** T04: every zone, how far it is from its minimum mix, and its businesses. */
export function DeliveryBusinessesView() {
  const { zones, error, isLoading } = useDeliveryBusinesses();

  return (
    <div className="grid gap-6">
      <RepartoTabs />
      <PageHeader
        eyebrow="A domicilio"
        title="Negocios"
        description="Los negocios que reparte Tlaco. Una zona abre a pedidos cuando completa su mezcla mínima."
        action={
          <Link href={`${BUSINESSES_PATH}/nuevo`} className={pageHeaderCta}>
            <Plus className="h-4 w-4" aria-hidden />
            Negocio
          </Link>
        }
      />
      {error ? <Notification tone="error" message={error} /> : null}
      {isLoading ? <LoadingBlock variant="skeleton" /> : null}
      {!isLoading && !error && zones.length === 0 ? <EmptyState icon={Hexagon} title="Todavía no hay zonas" description="Créala en Ajustes para empezar a registrar negocios." /> : null}

      {zones.map((zone) => (
        <section key={zone.zoneId} className="grid gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold text-foreground">{zone.zoneName}</h2>
            <span className="text-sm text-muted-foreground">
              {zone.readiness.ready ? "Lista para abrir" : `Faltan ${zone.readiness.missing}`}
            </span>
          </div>
          <div className={`${visitCard} grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8`}>
            {zone.readiness.mix.map((row) => (
              <div key={row.giro} className="grid gap-1.5">
                <span className="truncate text-xs text-muted-foreground">{row.label}</span>
                <span className="text-lg font-bold tabular-nums text-foreground">
                  {row.have} de {row.need}
                </span>
                <span className="h-2 rounded-full bg-border-soft">
                  <span className={`block h-2 rounded-full ${row.have >= row.need ? "bg-emerald-500" : "bg-amber-400"}`} style={{ width: `${Math.min(100, (row.have / row.need) * 100)}%` }} />
                </span>
              </div>
            ))}
          </div>

          {zone.businesses.length ? (
            <ul className={`${visitCard} grid divide-y divide-border-soft p-0`}>
              {zone.businesses.map((business) => (
                <li key={business.tenantId}>
                  <Link href={businessPath(business.tenantId)} className="flex min-h-11 items-center gap-3 p-4 hover:bg-border-soft/40">
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="truncate font-semibold text-foreground">{business.name}</span>
                      <span className="truncate text-sm text-muted-foreground">
                        {giroLabel(business.giro)} · {LEVEL_LABEL[business.level]} · {business.productCount} productos
                      </span>
                    </span>
                    <StatusBadge tone={STATUS_LABEL[business.status].tone} label={STATUS_LABEL[business.status].label} compact />
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Sin negocios todavía.</p>
          )}
        </section>
      ))}
    </div>
  );
}
