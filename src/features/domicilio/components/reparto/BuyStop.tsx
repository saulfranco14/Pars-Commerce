"use client";

import { Loader2, MessageSquareQuote, Phone, ShieldCheck } from "lucide-react";

import { useBuyStop } from "@/features/domicilio/hooks/useBuyStop";
import { PhotoInput } from "@/features/domicilio/components/comun/PhotoInput";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { IF_MISSING_LABEL } from "@/features/domicilio/constants/delivery";
import { neighborCard, neighborChip, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { priceNote } from "@/features/domicilio/helpers/courierStop";
import { lineDetail } from "@/features/domicilio/helpers/listLine";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CourierStopProps } from "@/features/domicilio/interfaces/courierComponents";

/** R13 / R07 / R23 / R08 / R22: at the counter. Read the lines aloud, seal, photo and pay. */
export function BuyStop({ courier, request, stop }: CourierStopProps) {
  const buy = useBuyStop(courier, request, stop);
  const busy = courier.busy !== null;
  const spin = (key: string) => (courier.busy === key ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null);

  return (
    <>
      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <div className="grid gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{stop.name}</h1>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
            Di: «Vengo por el pedido {request.number} de Tlaco»
          </p>
        </div>

        {buy.error ? <Notification tone="error" message={buy.error} /> : null}
        {buy.waiting ? <Notification tone="info" message={`Le preguntamos a ${request.firstName} por el precio. Espera su respuesta; si no contesta en 5 minutos, sigue sin ese producto.`} /> : null}

        <ul className="grid gap-3">
          {stop.items.map((item) => {
            const entry = buy.entries[item.id];
            const detail = lineDetail(item);
            const note = priceNote(item, entry);
            return (
              <li key={item.id} className={`${neighborCard} grid gap-3 p-4`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="grid gap-0.5">
                    <p className="text-lg font-bold text-foreground">
                      {item.quantity > 1 ? `${item.quantity} × ` : ""}
                      {item.name}
                    </p>
                    {detail ? <p className="text-sm text-foreground">{detail}</p> : null}
                    {item.note ? <p className="text-sm italic text-muted-foreground">«{item.note}»</p> : null}
                    <p className="text-sm text-muted-foreground">Debe costar {formatPesos((item.approvedUnitPrice ?? item.unitPrice) * item.quantity)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={item.name}>
                  <button type="button" role="radio" aria-checked={entry.bought} onClick={() => buy.setBought(item.id, true)} className={neighborChip(entry.bought)}>
                    Hay
                  </button>
                  <button type="button" role="radio" aria-checked={!entry.bought} onClick={() => buy.setBought(item.id, false)} className={neighborChip(!entry.bought)}>
                    Falta
                  </button>
                </div>
                {entry.bought ? (
                  <>
                    {item.pricePerKilo ? (
                      <FormInput label="¿Cuánto pesó? (gramos)" inputMode="numeric" placeholder={String(item.grams ?? "")} onChange={(event) => buy.setGrams(item.id, Number(event.target.value.replace(/\D/g, "")), item.pricePerKilo!)} hint={`A ${formatPesos(item.pricePerKilo)} el kilo`} />
                    ) : null}
                    <FormInput label="¿Cuánto te cobraron?" inputMode="decimal" value={entry.paid} onChange={(event) => buy.setPaid(item.id, event.target.value)} hint={note ?? undefined} />
                  </>
                ) : (
                  <p className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                    {request.firstName} eligió: «{IF_MISSING_LABEL[item.ifMissing]}».
                    {item.ifMissing === "llamar" ? (
                      <a href={`tel:${request.contactPhone}`} className={adminActionButtonSecondary}>
                        <Phone className="h-4 w-4" aria-hidden />
                        Llamar
                      </a>
                    ) : null}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        {buy.needsSeal ? (
          <section className={`${neighborCard} grid gap-3 p-4`} aria-label="Sello">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <ShieldCheck className="h-5 w-5 text-accent" aria-hidden />
              {buy.outOfSeals ? "Se acabaron tus sellos" : "Sella frente al negocio"}
            </h2>
            {buy.outOfSeals ? (
              <p className="text-sm text-muted-foreground">Engrapa la bolsa con el ticket y toma la foto en el mostrador. Le avisamos a {request.firstName} que va sin sello.</p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Sobre el nudo o el doblez, que no se pueda abrir sin romperlo. Te quedan {courier.home?.courier.sealsLeft}.</p>
                <FormInput label="Folio del sello" placeholder={courier.home?.courier.nextSeal ?? ""} autoCapitalize="characters" value={buy.folio} onChange={(event) => buy.setFolio(event.target.value)} />
              </>
            )}
            <PhotoInput title={buy.outOfSeals ? "Foto en el mostrador" : "Bolsa sellada"} hint={buy.outOfSeals ? "Bolsa cerrada y el negocio de fondo" : "Que se lea el folio"} capture="environment" file={buy.sealPhoto} onChange={buy.setSealPhoto} />
            <button type="button" disabled={busy} onClick={() => void buy.seal()} className={`${adminActionButtonPrimary} w-full`}>
              {spin(buy.outOfSeals ? "sin_sello" : "sello")}
              {buy.outOfSeals ? "Foto" : "Sellar"}
            </button>
          </section>
        ) : null}

        {buy.anyBought && !buy.needsSeal ? <PhotoInput title="Ticket" hint="Si no dan, la báscula" capture="environment" file={buy.ticket} onChange={buy.setTicket} /> : null}

        {buy.anyBought ? (
          <p className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Págale</span>
            <span className="text-4xl font-bold tracking-tight tabular-nums">{formatPesos(buy.total)}</span>
          </p>
        ) : null}
      </main>
      <StickyFooter>
        <div className={actionPair}>
          <button type="button" disabled={busy} onClick={() => void buy.noneHere()} className={adminActionButtonSecondary}>
            No hay
          </button>
          {buy.over.length && !buy.waiting ? (
            <button type="button" disabled={busy} onClick={() => void buy.askPrices()} className={adminActionButtonPrimary}>
              {spin("precio")}
              Preguntar
            </button>
          ) : (
            <button type="button" disabled={busy || buy.waiting || buy.needsSeal || (buy.anyBought && !buy.ticket)} onClick={() => void buy.pay()} className={adminActionButtonPrimary}>
              {spin("pagar")}
              Pagué
            </button>
          )}
        </div>
      </StickyFooter>
    </>
  );
}
