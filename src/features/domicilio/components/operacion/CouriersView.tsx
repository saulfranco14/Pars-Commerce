"use client";

import { Bike, Plus, UserRound } from "lucide-react";

import { useCouriersAdmin } from "@/features/domicilio/hooks/useCouriersAdmin";
import { RepartoTabs } from "@/features/domicilio/components/RepartoTabs";
import { NewCourierSheet } from "@/features/domicilio/components/operacion/NewCourierSheet";
import { SealRollSheet } from "@/features/domicilio/components/operacion/SealRollSheet";
import { AdminListCard } from "@/components/admin/AdminListCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary, pageHeaderCta } from "@/components/admin/actionButtonClasses";

import { MIN_SEALS, VEHICLE_LABEL } from "@/features/domicilio/constants/delivery";
import { formatPesos } from "@/features/qr/helpers/format";
import { formatMexicanPhoneInput } from "@/lib/phone";

import type { ApplicationStatus, CourierRow } from "@/features/domicilio/interfaces/courierAdmin";
import type { StatusTone } from "@/components/admin/StatusBadge";

const COURIER_STATUS: Record<CourierRow["status"], { label: string; tone: StatusTone }> = {
  activo: { label: "Activo", tone: "success" },
  suspendido: { label: "Suspendido", tone: "warning" },
  baja: { label: "Baja", tone: "neutral" },
};

const APPLICATION_LABEL: Record<ApplicationStatus, string> = {
  en_lista: "En lista",
  contactado: "Contactado",
  aprobado: "Aprobado",
  activo: "Activo",
  no_por_ahora: "No por ahora",
  salio: "Salió",
};

/** Who delivers, with seals and cash on shift; below, the waiting list from /repartidores. */
export function CouriersView() {
  const admin = useCouriersAdmin();
  const board = admin.board;
  const waiting = board?.applications.filter((row) => ["en_lista", "contactado", "aprobado"].includes(row.status)) ?? [];

  return (
    <div className="grid gap-6">
      <RepartoTabs />
      <PageHeader
        eyebrow="A domicilio"
        title="Repartidores"
        description="Quién reparte, cuántos sellos le quedan y la lista de espera. Nadie externo reparte sólo por propinas."
        action={
          <button type="button" onClick={() => admin.startDraft()} className={pageHeaderCta}>
            <Plus className="h-4 w-4" aria-hidden />
            Repartidor
          </button>
        }
      />
      {admin.error ? <Notification tone="error" message={admin.error} /> : null}
      {admin.actionError && !admin.draft && !admin.sealsFor ? <Notification tone="error" message={admin.actionError} /> : null}
      {admin.isLoading ? <LoadingBlock variant="skeleton" /> : null}

      {board ? (
        <>
          <section className="grid gap-3">
            <h2 className="text-lg font-bold text-foreground">Reparten</h2>
            {board.couriers.length === 0 ? <EmptyState icon={Bike} title="Todavía nadie reparte" description="Da de alta a quien va a repartir: tu familia primero." /> : null}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {board.couriers.map((courier) => {
                const status = COURIER_STATUS[courier.status];
                return (
                  <AdminListCard
                    key={courier.userId}
                    icon={UserRound}
                    title={courier.name}
                    badge={<StatusBadge tone={status.tone} label={courier.paused ? "En pausa" : status.label} compact />}
                    meta={`${VEHICLE_LABEL[courier.vehicle]} · ${formatMexicanPhoneInput(courier.phone)}${courier.email ? ` · ${courier.email}` : ""}`}
                    body={
                      <div className="grid gap-1 text-sm">
                        <span className={courier.sealsLeft < MIN_SEALS ? "font-semibold text-red-600" : "text-muted-foreground"}>{courier.sealsLeft} sellos</span>
                        <span className="text-muted-foreground">{courier.onShift ? `En turno en ${courier.onShift.zoneName}, trae ${formatPesos(courier.onShift.cashInHand)}` : "Sin turno"}</span>
                      </div>
                    }
                    actions={
                      <div className={actionPair}>
                        {courier.status === "activo" ? (
                          <button type="button" disabled={admin.busy !== null} onClick={() => void admin.setStatus(courier, "suspendido")} className={adminActionButtonSecondary}>
                            Suspender
                          </button>
                        ) : (
                          <button type="button" disabled={admin.busy !== null} onClick={() => void admin.setStatus(courier, "activo")} className={adminActionButtonSecondary}>
                            Activar
                          </button>
                        )}
                        <button type="button" onClick={() => admin.openSeals(courier)} className={adminActionButtonPrimary}>
                          Sellos
                        </button>
                      </div>
                    }
                  />
                );
              })}
            </div>
          </section>

          <section className="grid gap-3">
            <h2 className="text-lg font-bold text-foreground">Lista de espera</h2>
            {waiting.length === 0 ? <p className="text-sm text-muted-foreground">Nadie en espera. Quien se une en /repartidores aparece aquí.</p> : null}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {waiting.map((application) => (
                <AdminListCard
                  key={application.id}
                  icon={UserRound}
                  title={application.fullName}
                  badge={<StatusBadge tone="info" label={APPLICATION_LABEL[application.status]} compact />}
                  meta={`${VEHICLE_LABEL[application.vehicle]} · ${formatMexicanPhoneInput(application.phone)}`}
                  body={<p className="text-sm text-muted-foreground">{[application.zones.join(", "), application.shifts.join(", ")].filter(Boolean).join(" · ")}</p>}
                  actions={
                    <div className={actionPair}>
                      {application.status === "en_lista" ? (
                        <button type="button" disabled={admin.busy !== null} onClick={() => void admin.setApplication(application, "contactado")} className={adminActionButtonSecondary}>
                          Contactado
                        </button>
                      ) : (
                        <button type="button" disabled={admin.busy !== null} onClick={() => void admin.setApplication(application, "no_por_ahora")} className={adminActionButtonSecondary}>
                          Descartar
                        </button>
                      )}
                      <button type="button" onClick={() => admin.startDraft(application)} className={adminActionButtonPrimary}>
                        Alta
                      </button>
                    </div>
                  }
                />
              ))}
            </div>
          </section>
        </>
      ) : null}

      <NewCourierSheet admin={admin} />
      <SealRollSheet admin={admin} />
    </div>
  );
}
