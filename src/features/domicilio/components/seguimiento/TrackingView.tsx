"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, LifeBuoy, PhoneIncoming, XCircle } from "lucide-react";

import { useTracking } from "@/features/domicilio/hooks/useTracking";
import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { StepBar } from "@/features/domicilio/components/comun/StepBar";
import { CancelSheet } from "@/features/domicilio/components/seguimiento/CancelSheet";
import { CardPanel } from "@/features/domicilio/components/seguimiento/CardPanel";
import { CourierCard } from "@/features/domicilio/components/seguimiento/CourierCard";
import { DeliveryCode } from "@/features/domicilio/components/seguimiento/DeliveryCode";
import { OrderBreakdown } from "@/features/domicilio/components/seguimiento/OrderBreakdown";
import { PriceQuestion } from "@/features/domicilio/components/seguimiento/PriceQuestion";
import { RatingCard } from "@/features/domicilio/components/seguimiento/RatingCard";
import { TrackingSteps } from "@/features/domicilio/components/seguimiento/TrackingSteps";
import { TransferPanel } from "@/features/domicilio/components/seguimiento/TransferPanel";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary, adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { bigPrimary, bigSecondary, neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { DOMICILIO_PATH, LIST_PATH } from "@/features/domicilio/constants/routes";
import { awaitsPayment, isFinal, paidNote, paymentNotice, trackingHeadline } from "@/features/domicilio/helpers/trackingCopy";
import { formatPesos } from "@/features/qr/helpers/format";
import { formatMexicanPhoneInput } from "@/lib/phone";

import type { RatingInput, TrackedRequest } from "@/features/domicilio/interfaces/tracking";
import type { TrackingViewProps } from "@/features/domicilio/interfaces/trackingComponents";

const STEP_OF: Record<string, number> = { por_confirmar: 1, confirmado: 1, comprando: 2, en_camino: 3, entregado: 4 };

function payLabel(request: TrackedRequest): string {
  if (request.mode === "recoger") return "Pagas en cada negocio";
  if (request.status === "entregado") return "Pagaste";
  if (request.paymentMethod === "efectivo") return "Pagas en efectivo";
  return request.payment?.status === "pagado" ? "Pagado" : "Vas a pagar";
}

/** V15–V20 and E05: the neighbor follows the request with the link alone. */
export function TrackingView({ token }: TrackingViewProps) {
  const router = useRouter();
  const tracking = useTracking(token);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [called, setCalled] = useState(false);
  const [rating, setRating] = useState<RatingInput>({ courier: null, businesses: {} });
  const request = tracking.request;
  const title = request ? `Pedido ${request.number}` : "Tu pedido";
  const help = request ? (
    <a href={`tel:${request.helpPhone}`} className={adminActionButtonText}>
      <LifeBuoy className="h-4 w-4" aria-hidden />
      Ayuda
    </a>
  ) : null;

  if (!request) {
    return (
      <>
        <NeighborHeader backHref={DOMICILIO_PATH} title={title} hideList />
        <main className={`${neighborPage} grid max-w-2xl gap-4 py-6`}>
          {tracking.isLoading ? <LoadingBlock variant="skeleton" /> : null}
          {tracking.error ? <Notification tone="error" message={tracking.error} /> : null}
        </main>
      </>
    );
  }

  const headline = trackingHeadline(request);
  const notice = paymentNotice(request);
  const note = paidNote(request);
  const paying = awaitsPayment(request);
  const payAction =
    request.paymentMethod === "tarjeta" ? (
      <button type="button" disabled={tracking.busy === "tarjeta"} onClick={() => void tracking.payByCard()} className={adminActionButtonPrimary}>
        {tracking.busy === "tarjeta" ? "Abriendo…" : "Pagar"}
      </button>
    ) : (
      <button type="button" disabled={!tracking.proof || tracking.busy === "comprobante"} onClick={() => void tracking.sendProof()} className={adminActionButtonPrimary}>
        {tracking.busy === "comprobante" ? "Enviando…" : "Enviar"}
      </button>
    );
  const delivered = request.status === "entregado";
  const cancelled = request.status === "cancelado";
  const finish = async () => {
    const chose = rating.courier !== null || Object.keys(rating.businesses).length > 0;
    if (chose && !request.rated) await tracking.rate(rating);
    router.push(DOMICILIO_PATH);
  };

  return (
    <>
      <NeighborHeader backHref={DOMICILIO_PATH} title={title} action={help} />
      <main className={`${neighborPage} grid max-w-2xl gap-5 pb-8 pt-4`}>
        {!isFinal(request.status) && request.mode === "domicilio" ? <StepBar step={STEP_OF[request.status] ?? 1} of={4} /> : null}

        <div className="grid gap-1">
          {delivered ? <CircleCheck className="h-10 w-10 text-emerald-600" aria-hidden /> : null}
          {cancelled ? <XCircle className="h-10 w-10 text-muted-foreground" aria-hidden /> : null}
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{headline.title}</h1>
          <p className="text-sm text-muted-foreground">{headline.detail}</p>
        </div>

        {tracking.actionError ? <Notification tone="error" message={tracking.actionError} /> : null}
        {notice ? <Notification tone={notice.tone} message={notice.message} /> : null}
        {called ? <Notification tone="info" message="Te llamamos en 5 minutos para ver qué hacemos con lo comprado." /> : null}

        {paying && request.paymentMethod === "transferencia" ? <TransferPanel request={request} proof={tracking.proof} onProof={tracking.setProof} /> : null}
        {paying && request.paymentMethod === "tarjeta" ? <CardPanel request={request} /> : null}

        {request.status === "por_confirmar" && !paying && request.payment?.status !== "en_revision" ? (
          <div className={`${neighborCard} flex items-center gap-3 p-4`}>
            <PhoneIncoming className="h-6 w-6 shrink-0 text-accent" aria-hidden />
            <p className="text-sm text-foreground">
              Contesta al <span className="font-bold tabular-nums">{formatMexicanPhoneInput(request.helpPhone)}</span>. Es una llamada corta, sólo esta vez.
            </p>
          </div>
        ) : null}

        <PriceQuestion request={request} onAnswer={tracking.answerPrice} busy={tracking.busy} />
        <DeliveryCode request={request} />
        {request.courier && !isFinal(request.status) ? <CourierCard courier={request.courier} phone={request.status === "en_camino" ? request.courier.phone : null} /> : null}

        {cancelled && request.cancellation ? (
          <dl className={`${neighborCard} grid gap-2 p-4 text-sm`}>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Folio</dt>
              <dd className="font-semibold">{request.cancellation.folio}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Motivo</dt>
              <dd className="font-semibold">{request.cancellation.reason}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Cobrado</dt>
              <dd className="font-semibold tabular-nums">{formatPesos(request.boughtTotal)}</dd>
            </div>
          </dl>
        ) : (
          <>
            {!delivered ? (
              <section className={`${neighborCard} p-4`}>
                <TrackingSteps request={request} />
              </section>
            ) : null}
            <div className={`${neighborCard} grid gap-1 p-4`}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-muted-foreground">{payLabel(request)}</span>
                <span className="text-3xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(request.total)}</span>
              </p>
              {request.change && !delivered ? (
                <p className="text-sm text-muted-foreground">
                  Con {formatPesos(request.cashWith ?? 0)} te dan {formatPesos(request.change)} de cambio.
                </p>
              ) : null}
              {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
              {request.tip > 0 ? <p className="text-sm text-muted-foreground">Propina {formatPesos(request.tip)}, aparte y completa para quien entrega.</p> : null}
            </div>
            <OrderBreakdown request={request} />
          </>
        )}

        {delivered && !request.rated ? <RatingCard request={request} rating={rating} onChange={setRating} /> : null}
        {delivered && tracking.saved === "no" ? (
          <section className={`${neighborCard} grid gap-3 p-4`}>
            <p className="text-sm text-foreground">
              <span className="font-semibold">¿La guardo como tu lista?</span> La próxima vez es un toque.
            </p>
            <div className={actionPair}>
              <button type="button" onClick={tracking.skipSave} className={adminActionButtonSecondary}>
                Ahora no
              </button>
              <button type="button" disabled={tracking.busy === "guardar"} onClick={() => void tracking.saveList()} className={adminActionButtonPrimary}>
                Guardar
              </button>
            </div>
          </section>
        ) : null}
        {tracking.saved === "si" ? <Notification tone="success" message="Guardada. La encuentras en «Lo de siempre»." /> : null}
      </main>

      {paying ? (
        <StickyFooter>
          {request.canCancel ? (
            <div className={actionPair}>
              <button type="button" onClick={() => setCancelOpen(true)} className={adminActionButtonSecondary}>
                Cancelar
              </button>
              {payAction}
            </div>
          ) : (
            payAction
          )}
        </StickyFooter>
      ) : request.canCancel ? (
        <StickyFooter>
          <button type="button" onClick={() => setCancelOpen(true)} className={bigSecondary}>
            Cancelar
          </button>
        </StickyFooter>
      ) : null}
      {delivered ? (
        <StickyFooter>
          <div className={actionPair}>
            <a href={`tel:${request.helpPhone}`} className={adminActionButtonSecondary}>
              Reportar
            </a>
            <button type="button" disabled={tracking.busy === "calificar"} onClick={() => void finish()} className={adminActionButtonPrimary}>
              Listo
            </button>
          </div>
        </StickyFooter>
      ) : null}
      {cancelled ? (
        <StickyFooter>
          <div className={actionPair}>
            <Link href={DOMICILIO_PATH} className={adminActionButtonSecondary}>
              Inicio
            </Link>
            <Link href={LIST_PATH} className={adminActionButtonPrimary}>
              Mi lista
            </Link>
          </div>
        </StickyFooter>
      ) : null}
      {request.status === "no_entregado" ? (
        <StickyFooter>
          <a href={`tel:${request.helpPhone}`} className={bigPrimary}>
            Llamar
          </a>
        </StickyFooter>
      ) : null}

      {request.canCancel ? (
        <CancelSheet
          isOpen={cancelOpen}
          onClose={() => setCancelOpen(false)}
          token={token}
          request={request}
          onDone={(result) => {
            setCancelOpen(false);
            setCalled(result.called);
            void tracking.refresh();
          }}
        />
      ) : null}
    </>
  );
}
