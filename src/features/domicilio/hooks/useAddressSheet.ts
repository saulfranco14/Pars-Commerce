"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { useFingerprint } from "@/hooks/useFingerprint";
import { useMyPoint } from "@/features/growth/hooks/useMyPoint";

import { saveAddress } from "@/features/domicilio/services/checkoutApi";
import { addressSchema } from "@/features/domicilio/validations/checkoutSchemas";

import type { AddressValues, SavedAddress } from "@/features/domicilio/interfaces/checkout";
import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";

const EMPTY: AddressValues = { kind: "casa", label: "Mi casa", street: "", number: "", colonia: "", reference: "", recipientName: "", recipientPhone: "", isDefault: true };
const LABELS: Record<AddressValues["kind"], string> = { casa: "Mi casa", trabajo: "Mi trabajo", familiar: "Casa de mi familia" };

/** G01: the address and its pin. The server checks that the pin falls inside a zone. */
export function useAddressSheet(input: { center: GeoPoint | null; recipient: { name: string; phone: string }; onSaved: (saved: SavedAddress) => void }) {
  const fingerprint = useFingerprint();
  const me = useMyPoint();
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<AddressValues>({
    resolver: yupResolver(addressSchema),
    defaultValues: { ...EMPTY, recipientName: input.recipient.name, recipientPhone: input.recipient.phone },
  });
  const kind = form.watch("kind");

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    const at = point ?? me.point;
    if (!at) {
      setError("Toca el mapa donde está tu puerta.");
      return;
    }
    try {
      input.onSaved(await saveAddress(fingerprint, { ...values, lat: at.lat, lng: at.lng }));
      form.reset({ ...EMPTY, recipientName: values.recipientName, recipientPhone: values.recipientPhone, isDefault: false });
      setPoint(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar la dirección.");
    }
  });

  return {
    form,
    kind,
    pickKind: (next: AddressValues["kind"]) => {
      const label = form.getValues("label");
      form.setValue("kind", next);
      if (!label || Object.values(LABELS).includes(label)) form.setValue("label", LABELS[next]);
    },
    /** Until they tap the map, the pin rests where the phone is, or on the zone. */
    shownPoint: point ?? me.point ?? input.center,
    pinned: Boolean(point ?? me.point),
    setPoint,
    locate: me.locate,
    locating: me.status === "locating",
    denied: me.status === "denied",
    isDefault: form.watch("isDefault"),
    setDefault: (on: boolean) => form.setValue("isDefault", on),
    submit,
    saving: form.formState.isSubmitting,
    error,
  };
}
