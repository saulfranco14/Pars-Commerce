"use client";

import { useState } from "react";
import { Radar } from "lucide-react";

import { CloseShiftSheet } from "@/features/domicilio/components/reparto/CloseShiftSheet";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { bigSecondary, neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CourierScreenProps } from "@/features/domicilio/interfaces/courierComponents";

/** R14 and R15: waiting for a request, or paused after three noes in a row. */
export function WaitingScreen({ courier }: CourierScreenProps) {
  const home = courier.home!;
  const shift = home.shift!;
  const [closing, setClosing] = useState(false);
  const paused = home.courier.paused;

  return (
    <>
      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <div className="grid justify-items-center gap-2 py-6 text-center">
          <span className={`flex h-20 w-20 items-center justify-center rounded-full ${paused ? "bg-amber-100 text-amber-700" : "bg-accent/10 text-accent"}`}>
            <Radar className={`h-10 w-10 ${paused ? "" : "animate-pulse"}`} aria-hidden />
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{paused ? "¿Sigues en turno?" : "Esperando pedidos"}</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            {paused ? "Dijiste que no a 3 pedidos seguidos. Te pusimos en pausa para dárselos a alguien más. Rechazar no baja tu calificación." : `Estás en ${shift.zoneName}. Te avisamos aquí cuando llegue uno.`}
          </p>
        </div>

        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}

        <dl className="grid grid-cols-3 gap-2 text-center">
          <div className={`${neighborCard} grid gap-0.5 p-3`}>
            <dt className="text-xs text-muted-foreground">Entregas</dt>
            <dd className="text-xl font-bold tabular-nums">{shift.delivered}</dd>
          </div>
          <div className={`${neighborCard} grid gap-0.5 p-3`}>
            <dt className="text-xs text-muted-foreground">Propinas</dt>
            <dd className="text-xl font-bold tabular-nums">{formatPesos(shift.tips)}</dd>
          </div>
          <div className={`${neighborCard} grid gap-0.5 p-3`}>
            <dt className="text-xs text-muted-foreground">Traes</dt>
            <dd className="text-xl font-bold tabular-nums">{formatPesos(shift.cashInHand)}</dd>
          </div>
        </dl>
      </main>
      <StickyFooter>
        {paused ? (
          <div className={actionPair}>
            <button type="button" onClick={() => setClosing(true)} className={adminActionButtonSecondary}>
              Cerrar turno
            </button>
            <button type="button" disabled={courier.busy === "seguir"} onClick={() => void courier.resume()} className={adminActionButtonPrimary}>
              Sigo
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setClosing(true)} className={bigSecondary}>
            Cerrar turno
          </button>
        )}
      </StickyFooter>
      <CloseShiftSheet isOpen={closing} onClose={() => setClosing(false)} courier={courier} />
    </>
  );
}
