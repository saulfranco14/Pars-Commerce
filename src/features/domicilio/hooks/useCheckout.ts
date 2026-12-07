"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import useSWR from "swr";

import { useFingerprint } from "@/hooks/useFingerprint";

import { CHECKOUT_API, requestPath } from "@/features/domicilio/constants/routes";
import { cashWithOf, changeOf, tipOf } from "@/features/domicilio/helpers/checkoutMath";
import { fetchCheckout, placeCheckout } from "@/features/domicilio/services/checkoutApi";
import { checkoutSchema } from "@/features/domicilio/validations/checkoutSchemas";

import type { CheckoutContext, CheckoutValues, SavedAddress } from "@/features/domicilio/interfaces/checkout";

export type CheckoutStep = "entrega" | "datos" | "pago" | "revisa";

const STEP_FIELDS: Record<CheckoutStep, Array<keyof CheckoutValues>> = {
  entrega: ["mode", "addressId", "when", "scheduledFor"],
  datos: ["contactName", "contactPhone", "otherRecipient", "recipientName", "recipientPhone"],
  pago: ["paymentMethod", "cashChoice", "cashOther"],
  revisa: ["tip", "tipOther", "ifMissing", "accepted"],
};

const DEFAULTS: CheckoutValues = {
  mode: "domicilio",
  addressId: "",
  when: "ahora",
  scheduledFor: "",
  contactName: "",
  contactPhone: "",
  otherRecipient: false,
  recipientName: "",
  recipientPhone: "",
  paymentMethod: "efectivo",
  cashChoice: "exacto",
  cashOther: "",
  tip: 0,
  tipOther: "",
  ifMissing: "llamar",
  accepted: false,
};

/** Who picks up skips the payment step: they pay each business at the counter. */
function nextStep(step: CheckoutStep, mode: CheckoutValues["mode"]): CheckoutStep {
  if (step === "entrega") return "datos";
  if (step === "datos") return mode === "recoger" ? "revisa" : "pago";
  return "revisa";
}

function previousStep(step: CheckoutStep, mode: CheckoutValues["mode"]): CheckoutStep | null {
  if (step === "revisa") return mode === "recoger" ? "datos" : "pago";
  if (step === "pago") return "datos";
  if (step === "datos") return "entrega";
  return null;
}

function startingValues(context: CheckoutContext): CheckoutValues {
  const address = context.addresses.find((item) => item.isDefault) ?? context.addresses[0];
  const now = context.zone?.openNow !== false && (context.zone?.couriersOnShift ?? 0) > 0;
  return {
    ...DEFAULTS,
    addressId: address?.id ?? "",
    when: now ? "ahora" : "despues",
    contactName: [context.profile?.firstName, context.profile?.lastName].filter(Boolean).join(" "),
    contactPhone: context.profile?.phone ?? "",
    paymentMethod: context.zone?.cash === false && context.zone.transfer ? "transferencia" : "efectivo",
  };
}

/** «Pedir»: entrega, datos, pago and review over one form; the list is re-read by the server on submit. */
export function useCheckout() {
  const router = useRouter();
  const fingerprint = useFingerprint();
  const { data, error, isLoading, mutate } = useSWR(fingerprint ? [CHECKOUT_API, fingerprint] : null, ([, device]) => fetchCheckout(device), { revalidateOnFocus: false });
  const [step, setStep] = useState<CheckoutStep>("entrega");
  const [addressOpen, setAddressOpen] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const form = useForm<CheckoutValues>({ resolver: yupResolver(checkoutSchema), defaultValues: DEFAULTS, mode: "onTouched" });
  const { reset } = form;
  const seeded = useRef(false);
  const [tipOtherOpen, setTipOtherOpen] = useState(false);

  // Only the first load fills the form; later reloads (a new address) keep what was typed.
  useEffect(() => {
    if (!data || seeded.current) return;
    seeded.current = true;
    reset(startingValues(data));
  }, [data, reset]);

  const values = form.watch();
  const zone = data?.zone ?? null;
  const canNow = Boolean(zone?.openNow) && (values.mode === "recoger" || (zone?.couriersOnShift ?? 0) > 0);

  useEffect(() => {
    if (!canNow && values.when === "ahora") form.setValue("when", "despues");
  }, [canNow, values.when, form]);

  const fee = values.mode === "domicilio" ? (data?.zone?.fee ?? 0) : 0;
  const credit = values.mode === "domicilio" ? (data?.zone?.credit ?? 0) : 0;
  const total = (data?.list.total ?? 0) + fee - credit;
  const cashWith = cashWithOf(values, total);
  const address = data?.addresses.find((item) => item.id === values.addressId) ?? null;

  const goNext = async () => {
    const valid = await form.trigger(STEP_FIELDS[step]);
    if (valid) {
      setStep(nextStep(step, values.mode));
      window.scrollTo({ top: 0 });
    }
  };

  const submit = form.handleSubmit(async (checked) => {
    setPlaceError(null);
    try {
      const placed = await placeCheckout(fingerprint, {
        idempotencyKey,
        mode: checked.mode,
        addressId: checked.mode === "domicilio" ? checked.addressId : null,
        scheduledFor: checked.when === "despues" ? checked.scheduledFor : null,
        contactName: checked.contactName,
        contactPhone: checked.contactPhone,
        recipientName: checked.otherRecipient ? checked.recipientName : null,
        recipientPhone: checked.otherRecipient ? checked.recipientPhone : null,
        paymentMethod: checked.mode === "recoger" ? "efectivo" : checked.paymentMethod,
        cashWith: checked.mode === "recoger" ? null : cashWithOf(checked, total),
        tipAmount: checked.mode === "recoger" ? 0 : tipOf(checked),
        ifMissing: checked.ifMissing,
      });
      router.replace(requestPath(placed.token));
    } catch (err) {
      setPlaceError(err instanceof Error ? err.message : "No pudimos hacer tu pedido. Intenta de nuevo.");
    }
  });

  const addressSaved = async (saved: SavedAddress) => {
    await mutate();
    form.setValue("addressId", saved.id, { shouldValidate: true });
    setAddressOpen(false);
  };

  return {
    context: data ?? null,
    isLoading: !fingerprint || isLoading,
    error: error instanceof Error ? error.message : null,
    form,
    values,
    step,
    stepNumber: step === "entrega" ? 1 : step === "datos" ? 2 : 3,
    goNext,
    goBack: () => {
      const previous = previousStep(step, values.mode);
      if (previous) setStep(previous);
      return previous !== null;
    },
    fee,
    credit,
    total,
    cashWith,
    change: changeOf(cashWith, total),
    tip: tipOf(values),
    address,
    addressOpen,
    openAddress: () => setAddressOpen(true),
    closeAddress: () => setAddressOpen(false),
    addressSaved,
    goToStart: () => setStep("entrega"),
    tipOtherOpen,
    toggleTipOther: () => {
      if (tipOtherOpen) form.setValue("tipOther", "");
      else form.setValue("tip", 0);
      setTipOtherOpen(!tipOtherOpen);
    },
    submit,
    placing: form.formState.isSubmitting,
    placeError,
  };
}
