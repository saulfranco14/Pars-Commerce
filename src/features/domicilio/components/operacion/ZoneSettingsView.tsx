"use client";

import { MapPinned, Plus, Settings2 } from "lucide-react";

import { useNewZone } from "@/features/domicilio/hooks/useNewZone";
import { useZoneSettings } from "@/features/domicilio/hooks/useZoneSettings";
import { RepartoTabs } from "@/features/domicilio/components/RepartoTabs";
import { NewZoneSheet } from "@/features/domicilio/components/operacion/NewZoneSheet";
import { ZoneSettingsSheet } from "@/features/domicilio/components/operacion/ZoneSettingsSheet";
import { AdminListCard } from "@/components/admin/AdminListCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { pageHeaderCta, pageSecondaryAction } from "@/components/admin/actionButtonClasses";

import { formatPesos } from "@/features/qr/helpers/format";

import type { ZoneSettings } from "@/features/domicilio/interfaces/payments";
import type { StatusTone } from "@/components/admin/StatusBadge";

const STATUS: Record<ZoneSettings["status"], { label: string; tone: StatusTone }> = {
  abierta: { label: "Recibe pedidos", tone: "success" },
  pausada: { label: "En pausa", tone: "warning" },
  armando: { label: "Armando", tone: "neutral" },
};

function methods(zone: ZoneSettings): string {
  return [zone.cash && "Efectivo", zone.transfer && "Transferencia", zone.card && "Tarjeta", zone.credit && "Saldo a favor"].filter(Boolean).join(" · ") || "Sin formas de pago";
}

/** T09: each zone's switches, prices and limits. */
export function ZoneSettingsView() {
  const admin = useZoneSettings();
  const newZone = useNewZone(admin.refresh);

  return (
    <div className="grid gap-6">
      <RepartoTabs />
      <PageHeader
        eyebrow="A domicilio"
        title="Ajustes"
        description="Qué acepta cada zona, cuánto cuesta el envío y sus límites. Lo que pide el contador o el abogado se queda apagado hasta su visto bueno."
        action={
          <button type="button" onClick={newZone.open} className={pageHeaderCta}>
            <Plus className="h-4 w-4" aria-hidden />
            Crear
          </button>
        }
      />
      {admin.error ? <Notification tone="error" message={admin.error} /> : null}
      {admin.isLoading ? <LoadingBlock variant="skeleton" /> : null}
      {admin.zones && admin.zones.length === 0 ? <EmptyState icon={MapPinned} title="Todavía no hay zonas" description="Crea la primera con su colonia y su centro; después registras sus negocios." /> : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {admin.zones?.map((zone) => {
          const status = STATUS[zone.status];
          return (
            <AdminListCard
              key={zone.id}
              icon={Settings2}
              title={zone.name}
              badge={<StatusBadge tone={status.tone} label={status.label} compact />}
              meta={zone.municipio}
              body={
                <div className="grid gap-1 text-sm text-muted-foreground">
                  <span>{methods(zone)}</span>
                  <span>
                    Envío {zone.fees.map((fee) => formatPesos(fee)).join(" / ")} · Fondo {formatPesos(zone.maxFloat)}
                  </span>
                  {zone.missing > 0 ? <span>Faltan {zone.missing} negocios para abrir.</span> : null}
                </div>
              }
              actions={
                <button type="button" onClick={() => admin.open(zone)} className={pageSecondaryAction}>
                  Editar
                </button>
              }
            />
          );
        })}
      </div>

      <ZoneSettingsSheet admin={admin} />
      <NewZoneSheet zone={newZone} />
    </div>
  );
}
