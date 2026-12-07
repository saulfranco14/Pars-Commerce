"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShoppingBasket } from "lucide-react";

import { useCheckout } from "@/features/domicilio/hooks/useCheckout";
import { AddressSheet } from "@/features/domicilio/components/vecino/AddressSheet";
import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { StepBar } from "@/features/domicilio/components/comun/StepBar";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { ContactStep } from "@/features/domicilio/components/pedir/ContactStep";
import { DeliveryStep } from "@/features/domicilio/components/pedir/DeliveryStep";
import { PaymentStep } from "@/features/domicilio/components/pedir/PaymentStep";
import { ReviewStep } from "@/features/domicilio/components/pedir/ReviewStep";
import { EmptyState } from "@/components/admin/EmptyState";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { pageSecondaryAction } from "@/components/admin/actionButtonClasses";

import { bigPrimary, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { DOMICILIO_PATH, LIST_PATH, requestPath } from "@/features/domicilio/constants/routes";

const TITLES = { entrega: "¿Cómo lo recibes?", datos: "Tus datos", pago: "¿Cómo pagas?", revisa: "Revisa y pide" } as const;

/** V08–V14: from the list to «Pedir», three steps and a review. */
export function CheckoutView() {
  const router = useRouter();
  const checkout = useCheckout();
  const { context, step } = checkout;
  const title = TITLES[step];
  const back = () => {
    if (!checkout.goBack()) router.push(LIST_PATH);
  };

  if (checkout.isLoading || checkout.error || !context || context.list.count === 0 || context.blocker || !context.zone) {
    return (
      <>
        <NeighborHeader backHref={LIST_PATH} title="Pedir" hideList />
        <main className={`${neighborPage} grid max-w-2xl gap-4 py-6`}>
          {checkout.isLoading ? <LoadingBlock variant="skeleton" /> : null}
          {checkout.error ? <Notification tone="error" message={checkout.error} /> : null}
          {context && context.list.count === 0 ? (
            <EmptyState icon={ShoppingBasket} title="Tu lista está vacía" description="Agrega lo que necesitas de los negocios de tu colonia." action={<Link href={DOMICILIO_PATH} className={pageSecondaryAction}>Buscar</Link>} />
          ) : null}
          {context?.blocker ? <Notification tone="warning" message={context.blocker} /> : null}
          {context?.blocker ? (
            <Link href={LIST_PATH} className={bigPrimary}>
              Mi lista
            </Link>
          ) : null}
        </main>
      </>
    );
  }

  return (
    <>
      <NeighborHeader onBack={back} title={title} hideList />
      <form onSubmit={(event) => (step === "revisa" ? void checkout.submit(event) : (event.preventDefault(), void checkout.goNext()))} noValidate>
        <main className={`${neighborPage} grid max-w-2xl gap-5 pb-8 pt-4`}>
          <h1 className="sr-only">{title}</h1>
          {step !== "revisa" ? <StepBar step={checkout.stepNumber} of={3} /> : null}
          {context.activeToken ? (
            <Notification tone="info" title="Ya tienes un pedido en curso" message={<Link href={requestPath(context.activeToken)} className="font-semibold underline">Ver mi pedido</Link>} />
          ) : null}
          {step === "entrega" ? <DeliveryStep checkout={checkout} /> : null}
          {step === "datos" ? <ContactStep checkout={checkout} /> : null}
          {step === "pago" ? <PaymentStep checkout={checkout} /> : null}
          {step === "revisa" ? <ReviewStep checkout={checkout} /> : null}
          {checkout.placeError ? <Notification tone="error" message={checkout.placeError} /> : null}
        </main>
        <StickyFooter summary={step === "revisa" ? null : { label: checkout.fee > 0 || checkout.values.mode === "domicilio" ? "Total con envío" : "Total", amount: checkout.total }}>
          <button type="submit" disabled={checkout.placing} className={bigPrimary}>
            {checkout.placing ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
            {step === "revisa" ? (checkout.placing ? "Pidiendo…" : "Pedir") : "Continuar"}
          </button>
        </StickyFooter>
      </form>
      <AddressSheet
        isOpen={checkout.addressOpen}
        onClose={checkout.closeAddress}
        center={context.zone.center}
        recipient={{ name: checkout.values.contactName, phone: checkout.values.contactPhone }}
        onSaved={(saved) => void checkout.addressSaved(saved)}
      />
    </>
  );
}
