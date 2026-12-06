"use client";

import { CircleCheck, LifeBuoy, Loader2, PackageCheck, ShieldCheck, XCircle } from "lucide-react";

import { useSupply } from "@/features/domicilio/hooks/useSupply";
import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { CourierCard } from "@/features/domicilio/components/seguimiento/CourierCard";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary, adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { VEHICLE_LABEL } from "@/features/domicilio/constants/delivery";
import { bigPrimary, neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { clockLabel } from "@/features/domicilio/helpers/deliveryTime";
import { lineDetail } from "@/features/domicilio/helpers/listLine";
import { supplyStage } from "@/features/domicilio/helpers/supplyStage";
import { formatPesos } from "@/features/qr/helpers/format";

import type { SupplyScreenProps } from "@/features/domicilio/interfaces/supplyComponents";
import type { SupplyView } from "@/features/domicilio/interfaces/supply";

function headline(view: SupplyView, stage: ReturnType<typeof supplyStage>): { title: string; detail: string } {
  const courier = view.courier?.name.split(" ")[0] ?? "Tlaco";
  const comes = view.pickup ? `${view.forName} pasa por él` : `${courier} pasa por él`;
  switch (stage) {
    case "preguntar":
      return { title: "¿Lo tienes?", detail: view.pickup ? `${view.forName} pasa a recogerlo y te paga ahí mismo.` : "Pasamos en unos minutos y te pagamos ahí mismo." };
    case "preparar":
      return { title: "Gracias, prepáralo", detail: `${comes}. Te dirá «Pedido ${view.number}» y te paga ${formatPesos(view.total)}.` };
    case "listo":
      return { title: "Junta todo en una bolsa", detail: view.pickup ? `${view.forName} ya sabe que está listo.` : "No necesitas sello, etiqueta ni impresora." };
    case "llego":
      return { title: `${view.pickup ? view.forName : courier} llegó`, detail: view.pickup ? `Te dirá «Pedido ${view.number}».` : `Te dirá «Pedido ${view.number} de Tlaco», revisará contigo y sellará la bolsa.` };
    case "cobrado":
      return { title: `Recibiste ${formatPesos(view.paidAmount ?? view.total)}`, detail: view.closedAt ? `Se lo llevaron a la ${clockLabel(view.closedAt)}.` : "Ya se lo llevaron." };
    case "pagado":
      return { title: `Recibiste ${formatPesos(view.paidAmount ?? view.total)}`, detail: "Ya es tuyo. No hay liquidación pendiente." };
    case "sin_producto":
      return { title: "Gracias por avisar", detail: "Le dijimos que no había. No tienes que hacer nada más." };
    default:
      return { title: "Se canceló este pedido", detail: "No tienes que preparar nada." };
  }
}

/** N01–N09: the business link. No password, no app, never the neighbor's address or phone. */
export function SupplyScreen({ token }: SupplyScreenProps) {
  const supply = useSupply(token);
  const view = supply.view;

  if (!view) {
    return (
      <main className={`${neighborPage} grid max-w-xl gap-4 py-8`}>
        {supply.isLoading ? <LoadingBlock variant="skeleton" /> : null}
        {supply.error ? <Notification tone="error" message={supply.error} /> : null}
      </main>
    );
  }

  const stage = supplyStage(view);
  const text = headline(view, stage);
  const amount = view.paidAmount ?? view.total;
  const spinner = (action: string) => (supply.busy === action ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border-soft bg-surface/95 backdrop-blur">
        <div className={`${neighborPage} flex max-w-xl items-center gap-3 py-2`}>
          <BusinessLogo name={view.business.name} logoUrl={view.business.logoUrl} color={view.business.color} className="h-10 w-10 text-[10px]" />
          <span className="grid min-w-0 flex-1">
            <span className="truncate font-bold text-foreground">{view.business.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              Pedido {view.number}, para {view.forName}
            </span>
          </span>
          <a href={`tel:${view.helpPhone}`} className={adminActionButtonText}>
            <LifeBuoy className="h-4 w-4" aria-hidden />
            Ayuda
          </a>
        </div>
      </header>

      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <div className="grid gap-1">
          {stage === "pagado" || stage === "cobrado" ? <CircleCheck className="h-10 w-10 text-emerald-600" aria-hidden /> : null}
          {stage === "cancelado" ? <XCircle className="h-10 w-10 text-muted-foreground" aria-hidden /> : null}
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{text.title}</h1>
          <p className="text-sm text-muted-foreground">{text.detail}</p>
        </div>

        {supply.actionError ? <Notification tone="error" message={supply.actionError} /> : null}
        {supply.reported ? <Notification tone="warning" message="Le avisamos a Tlaco. Te llamamos para arreglarlo." /> : null}

        <section className={`${neighborCard} grid gap-2 p-4`} aria-label="Qué lleva">
          <ul className="grid gap-2">
            {view.items.map((item) => {
              const detail = lineDetail(item);
              return (
                <li key={item.id} className={`flex justify-between gap-3 ${item.status === "falta" ? "text-muted-foreground line-through" : "text-foreground"}`}>
                  <span>
                    <span className="font-semibold">
                      {item.quantity > 1 ? `${item.quantity} × ` : ""}
                      {item.name}
                    </span>
                    {detail ? <span className="block text-sm text-muted-foreground">{detail}</span> : null}
                    {item.note ? <span className="block text-sm italic text-muted-foreground">«{item.note}»</span> : null}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatPesos(item.total)}</span>
                </li>
              );
            })}
          </ul>
          <p className="flex items-baseline justify-between border-t border-border-soft pt-3">
            <span className="text-sm text-muted-foreground">{stage === "cobrado" || stage === "pagado" ? "Te pagaron" : "Te pagan"}</span>
            <span className="text-4xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(amount)}</span>
          </p>
        </section>

        {stage === "preguntar" ? <p className="text-sm text-muted-foreground">No pagas comisión. No tienes que instalar nada.</p> : null}

        {view.courier && !view.pickup && (stage === "preparar" || stage === "listo" || stage === "llego") ? (
          <CourierCard courier={view.courier} detail={`Repartidor de Tlaco, ${VEHICLE_LABEL[view.courier.vehicle]}`} />
        ) : null}

        {stage === "preparar" ? <p className="text-sm text-muted-foreground">Cuando esté listo, avísale con un toque. Así no espera nadie.</p> : null}

        {stage === "listo" && !view.pickup ? (
          <div className={`${neighborCard} flex gap-3 p-4`}>
            <ShieldCheck className="h-6 w-6 shrink-0 text-accent" aria-hidden />
            <p className="text-sm text-foreground">El repartidor revisa contigo y pega un sello de Tlaco frente a ti. Si la bolsa llega rota, la pérdida es de Tlaco, no tuya.</p>
          </div>
        ) : null}

        {stage === "llego" ? (
          <div className={`${neighborCard} flex gap-3 p-4`}>
            <PackageCheck className="h-6 w-6 shrink-0 text-accent" aria-hidden />
            <p className="text-sm text-foreground">
              Te paga <span className="font-bold">{formatPesos(amount)}</span> en efectivo, antes de llevarse la bolsa. Si no es la persona de la foto, no entregues y llama a Tlaco.
            </p>
          </div>
        ) : null}

        {(stage === "cobrado" || stage === "pagado") && view.seals.length ? (
          <dl className={`${neighborCard} grid gap-2 p-4 text-sm`}>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Sello</dt>
              <dd className="font-semibold">{view.seals.join(", ")}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Comisión</dt>
              <dd className="font-semibold">{formatPesos(0)}</dd>
            </div>
          </dl>
        ) : null}
      </main>

      {stage === "preguntar" ? (
        <StickyFooter>
          <div className={actionPair}>
            <button type="button" disabled={supply.busy !== null} onClick={() => void supply.act("no_hay")} className={adminActionButtonSecondary}>
              {spinner("no_hay")}
              No hay
            </button>
            <button type="button" disabled={supply.busy !== null} onClick={() => void supply.act("tengo")} className={adminActionButtonPrimary}>
              {spinner("tengo")}
              Sí tengo
            </button>
          </div>
        </StickyFooter>
      ) : null}
      {stage === "preparar" ? (
        <StickyFooter>
          <button type="button" disabled={supply.busy !== null} onClick={() => void supply.act("listo")} className={bigPrimary}>
            {spinner("listo")}
            Listo
          </button>
        </StickyFooter>
      ) : null}
      {stage === "cobrado" && !supply.reported ? (
        <StickyFooter>
          <div className={actionPair}>
            <button type="button" disabled={supply.busy !== null} onClick={() => void supply.act("no_recibi")} className={adminActionButtonSecondary}>
              {spinner("no_recibi")}
              No recibí
            </button>
            <button type="button" disabled={supply.busy !== null} onClick={() => void supply.act("recibi")} className={adminActionButtonPrimary}>
              {spinner("recibi")}
              Listo
            </button>
          </div>
        </StickyFooter>
      ) : null}
    </>
  );
}
