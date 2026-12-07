"use client";

import { Banknote, Scale, Stamp, Wallet } from "lucide-react";

import { useCutsAdmin } from "@/features/domicilio/hooks/useCutsAdmin";
import { RepartoTabs } from "@/features/domicilio/components/RepartoTabs";
import { CutReviewSheet } from "@/features/domicilio/components/operacion/CutReviewSheet";
import { EmptyState } from "@/components/admin/EmptyState";
import { MetricsStrip } from "@/components/admin/MetricsStrip";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { cutState, needsReview, sealState, shiftDay, signedPesos } from "@/features/domicilio/helpers/cutRows";
import { clockLabel } from "@/features/domicilio/helpers/deliveryTime";
import { formatPesos } from "@/features/qr/helpers/format";

const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const td = "px-3 py-2.5 text-sm tabular-nums";

/** T08: what each shift took out, paid, collected and handed in; tips never show here. */
export function CutsView() {
  const admin = useCutsAdmin();
  const board = admin.board;

  return (
    <div className="grid gap-6">
      <RepartoTabs />
      <PageHeader eyebrow="A domicilio" title="Cortes" description="El efectivo de cada turno. Las propinas no aparecen aquí: son de quien reparte." />
      {admin.error ? <Notification tone="error" message={admin.error} /> : null}
      {admin.actionError && !admin.reviewing ? <Notification tone="error" message={admin.actionError} /> : null}
      {admin.isLoading ? <LoadingBlock variant="skeleton" /> : null}

      {board ? (
        <>
          <MetricsStrip
            metrics={[
              { label: "En la calle ahora", value: formatPesos(board.onStreet), icon: Wallet, tone: "accent" },
              { label: "Diferencia esta semana", value: signedPesos(board.weekDifference), icon: Scale, tone: Math.abs(board.weekDifference) >= 0.01 ? "red" : "emerald" },
              { label: "Turnos cerrados", value: board.closedThisWeek, icon: Banknote, hint: "Esta semana" },
            ]}
          />

          <section className="grid gap-3">
            <h2 className="text-lg font-bold text-foreground">Turnos</h2>
            {board.shifts.length === 0 ? <EmptyState icon={Banknote} title="Todavía no hay turnos" description="Cuando alguien abra turno, aquí ves su fondo y su corte." /> : null}
            {board.shifts.length ? (
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
                <table className="w-full min-w-[760px]">
                  <thead className="border-b border-border-soft">
                    <tr>
                      <th className={th}>Persona</th>
                      <th className={th}>Turno</th>
                      <th className={`${th} text-right`}>Fondo</th>
                      <th className={`${th} text-right`}>Pagó</th>
                      <th className={`${th} text-right`}>Cobró</th>
                      <th className={`${th} text-right`}>Debe entregar</th>
                      <th className={`${th} text-right`}>Entregó</th>
                      <th className={th}>Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-soft">
                    {board.shifts.map((row) => {
                      const state = cutState(row);
                      return (
                        <tr key={row.id}>
                          <td className={`${td} font-semibold`}>
                            {row.courierName}
                            <span className="block text-xs font-normal text-muted-foreground">{row.zoneName}</span>
                          </td>
                          <td className={td}>
                            {shiftDay(row.openedAt)} {clockLabel(row.openedAt)}
                            {row.closedAt ? <span className="block text-xs text-muted-foreground">a {clockLabel(row.closedAt)}</span> : null}
                          </td>
                          <td className={`${td} text-right`}>{formatPesos(row.float)}</td>
                          <td className={`${td} text-right`}>{formatPesos(row.paidBusinesses)}</td>
                          <td className={`${td} text-right`}>{formatPesos(row.collected - row.returned)}</td>
                          <td className={`${td} text-right font-semibold`}>{formatPesos(row.expected)}</td>
                          <td className={`${td} text-right`}>{row.handedIn === null ? "—" : formatPesos(row.handedIn)}</td>
                          <td className={td}>
                            <div className="flex items-center gap-2">
                              <StatusBadge tone={state.tone} label={state.label} compact />
                              {needsReview(row) ? (
                                <button type="button" onClick={() => admin.openReview(row)} className={adminActionButtonText}>
                                  Revisar
                                </button>
                              ) : null}
                            </div>
                            {row.reason ? <span className="mt-1 block text-xs text-muted-foreground">{row.reason}</span> : null}
                            {row.reviewNote ? <span className="mt-0.5 block text-xs text-muted-foreground">Nota: {row.reviewNote}</span> : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>

          <section className="grid gap-3">
            <h2 className="text-lg font-bold text-foreground">Sellos</h2>
            {board.seals.length === 0 ? <EmptyState icon={Stamp} title="Nadie tiene sellos" description="Entrega un rollo desde Repartidores." /> : null}
            {board.seals.length ? (
              <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
                <table className="w-full min-w-[520px]">
                  <thead className="border-b border-border-soft">
                    <tr>
                      <th className={th}>Persona</th>
                      <th className={th}>Rollo</th>
                      <th className={`${th} text-right`}>Usados</th>
                      <th className={`${th} text-right`}>Le quedan</th>
                      <th className={th}>Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-soft">
                    {board.seals.map((row) => {
                      const state = sealState(row);
                      return (
                        <tr key={row.courierName}>
                          <td className={`${td} font-semibold`}>{row.courierName}</td>
                          <td className={td}>{row.rolls}</td>
                          <td className={`${td} text-right`}>{row.used}</td>
                          <td className={`${td} text-right font-semibold`}>{row.left}</td>
                          <td className={td}>
                            <StatusBadge tone={state.tone} label={state.label} compact />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      <CutReviewSheet admin={admin} />
    </div>
  );
}
