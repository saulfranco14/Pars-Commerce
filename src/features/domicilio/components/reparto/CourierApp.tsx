"use client";

import Link from "next/link";
import { CircleCheck, LifeBuoy, WifiOff } from "lucide-react";

import { useCourier } from "@/features/domicilio/hooks/useCourier";
import { useOnline } from "@/features/domicilio/hooks/useOnline";
import { BuyStop } from "@/features/domicilio/components/reparto/BuyStop";
import { CollectScreen } from "@/features/domicilio/components/reparto/CollectScreen";
import { DoorScreen } from "@/features/domicilio/components/reparto/DoorScreen";
import { NewRequest } from "@/features/domicilio/components/reparto/NewRequest";
import { RouteScreen } from "@/features/domicilio/components/reparto/RouteScreen";
import { ShiftStart } from "@/features/domicilio/components/reparto/ShiftStart";
import { WaitingScreen } from "@/features/domicilio/components/reparto/WaitingScreen";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { TLACO_HELP_PHONE } from "@/features/domicilio/constants/delivery";
import { bigPrimary, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { COURIER_JOIN_PATH } from "@/features/domicilio/constants/routes";
import { currentStop } from "@/features/domicilio/helpers/courierStop";
import { formatPesos } from "@/features/qr/helpers/format";

import type { useCourier as UseCourier } from "@/features/domicilio/hooks/useCourier";

function Screen({ courier }: { courier: ReturnType<typeof UseCourier> }) {
  const home = courier.home!;
  if (courier.closed) {
    const closed = courier.closed;
    return (
      <>
        <main className={`${neighborPage} grid max-w-xl gap-4 pb-8 pt-6`}>
          <CircleCheck className="h-12 w-12 text-emerald-600" aria-hidden />
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Turno cerrado</h1>
          <p className="text-5xl font-bold tracking-tight tabular-nums">{formatPesos(closed.handedIn)}</p>
          <Notification tone={closed.difference === 0 ? "success" : "warning"} message={closed.difference === 0 ? "Cuadra exacto." : `Hay una diferencia de ${formatPesos(Math.abs(closed.difference))}. La revisamos contigo.`} />
          <p className="text-sm text-muted-foreground">
            {closed.delivered} {closed.delivered === 1 ? "entrega" : "entregas"}. Tus propinas: {formatPesos(closed.tips)}, completas para ti.
          </p>
        </main>
        <StickyFooter>
          <button type="button" onClick={courier.clearClosed} className={bigPrimary}>
            Listo
          </button>
        </StickyFooter>
      </>
    );
  }
  if (courier.collecting) return <CollectScreen courier={courier} />;
  if (!home.shift) return <ShiftStart courier={courier} />;

  const request = home.requests[0];
  if (!request) return <WaitingScreen courier={courier} />;
  if (!request.accepted) return <NewRequest courier={courier} request={request} />;
  if (request.status === "no_entregado") {
    return (
      <main className={`${neighborPage} grid max-w-xl gap-4 pb-8 pt-6`}>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Esperamos a Tlaco</h1>
        <Notification tone="info" message="Quedó registrado que nadie abrió. Te llamamos para decirte si regresas o llevas la compra de vuelta." />
      </main>
    );
  }
  const stop = request.status === "comprando" ? currentStop(request) : null;
  if (!stop) return <DoorScreen courier={courier} request={request} />;
  return stop.arrivedAt ? <BuyStop key={stop.id} courier={courier} request={request} stop={stop} /> : <RouteScreen courier={courier} request={request} stop={stop} />;
}

/** /reparto: one screen at a time, decided by the shift and the request in hand. */
export function CourierApp() {
  const courier = useCourier();
  const online = useOnline();
  const home = courier.home;
  const request = home?.requests[0];
  const status = !home?.shift ? "Sin turno" : request ? `Pedido ${request.number}` : home.courier.paused ? "En pausa" : `En turno, ${home.shift.zoneName}`;

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border-soft bg-surface/95 backdrop-blur">
        <div className={`${neighborPage} flex max-w-xl items-center gap-3 py-2`}>
          <span className="grid min-w-0 flex-1">
            <span className="truncate text-sm font-bold text-foreground">{home ? status : "Reparto"}</span>
            {home?.shift ? <span className="text-xs text-muted-foreground">Traes {formatPesos(home.shift.cashInHand)}</span> : null}
          </span>
          <a href={`tel:${home?.helpPhone ?? TLACO_HELP_PHONE}`} className={adminActionButtonText}>
            <LifeBuoy className="h-4 w-4" aria-hidden />
            Ayuda
          </a>
        </div>
      </header>

      {!online ? (
        <div className={`${neighborPage} max-w-xl pt-3`}>
          <Notification tone="warning" title="Sin internet" message={<span className="flex items-start gap-2"><WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Sigue con la entrega y vuelve a tocar el botón cuando regrese la señal. El código del vecino sí necesita señal: si no hay, llama a Tlaco desde la puerta.</span>} />
        </div>
      ) : null}

      {home ? (
        <Screen courier={courier} />
      ) : (
        <main className={`${neighborPage} grid max-w-xl gap-4 py-6`}>
          {courier.isLoading ? <LoadingBlock variant="skeleton" /> : null}
          {courier.error ? <Notification tone="error" message={courier.error} /> : null}
          {courier.error ? (
            <Link href={COURIER_JOIN_PATH} className={bigPrimary}>
              Unirme
            </Link>
          ) : null}
        </main>
      )}
    </div>
  );
}
