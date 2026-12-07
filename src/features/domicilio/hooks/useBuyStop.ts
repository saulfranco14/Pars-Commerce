"use client";

import { useEffect, useState } from "react";

import { boughtLines, defaultEntry, overLimit, priceFromGrams, stopPaid } from "@/features/domicilio/helpers/courierStop";
import { currentPoint } from "@/features/growth/helpers/geolocate";

import type { useCourier } from "@/features/domicilio/hooks/useCourier";
import type { LineEntry } from "@/features/domicilio/helpers/courierStop";
import type { CourierRequest, CourierStop } from "@/features/domicilio/interfaces/courier";

/** R13 / R07 / R22: check the lines, seal the bag in front of the business, photo the ticket and pay. */
export function useBuyStop(courier: ReturnType<typeof useCourier>, request: CourierRequest, stop: CourierStop) {
  const [entries, setEntries] = useState<Record<string, LineEntry>>(() => Object.fromEntries(stop.items.map((item) => [item.id, defaultEntry(item)])));
  const [folio, setFolio] = useState("");
  const [sealPhoto, setSealPhoto] = useState<File | null>(null);
  const [ticket, setTicket] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  // A price the neighbor just approved replaces what was typed.
  useEffect(() => {
    setEntries((current) => {
      const next = { ...current };
      for (const item of stop.items) {
        if (item.approvedUnitPrice !== null) next[item.id] = { bought: true, paid: String(Math.round(item.approvedUnitPrice * item.quantity * 100) / 100) };
        if (item.status === "falta") next[item.id] = { ...next[item.id], bought: false };
      }
      return next;
    });
  }, [stop.items]);

  const home = courier.home!;
  const anyBought = Object.values(entries).some((entry) => entry.bought);
  const sealed = stop.seals.length > 0 || stop.unsealed;
  const needsSeal = home.courier.sealsRequired && anyBought && !sealed;
  const outOfSeals = home.courier.sealsLeft === 0;
  const over = overLimit(stop.items, entries).filter((item) => item.approvedUnitPrice === null);
  const waiting = stop.items.some((item) => item.proposedUnitPrice !== null && item.approvedUnitPrice === null && item.status !== "falta");

  const seal = async () => {
    setLocalError(null);
    if (!sealPhoto) return setLocalError("Toma la foto de la bolsa sellada.");
    if (outOfSeals) return void courier.actWithPhoto(request.id, { action: "sin_sello", stopId: stop.id, photo: sealPhoto });
    if (!/^[A-Za-z]{1,2}-?\d{1,6}$/.test(folio.trim())) return setLocalError("Escribe el folio del sello, como A-416.");
    let point;
    try {
      point = await currentPoint();
    } catch {
      return setLocalError("Activa tu ubicación para sellar.");
    }
    const normalized = folio.trim().toUpperCase().replace(/^([A-Z]{1,2})-?(\d+)$/, "$1-$2");
    const result = await courier.actWithPhoto(request.id, { action: "sello", stopId: stop.id, folio: normalized, lat: point.lat, lng: point.lng, photo: sealPhoto });
    if (result) setSealPhoto(null);
  };

  const askPrices = async () => {
    for (const item of over) {
      const entry = entries[item.id];
      const unitPrice = Math.round((Number(entry.paid.replace(/[^\d.]/g, "")) / item.quantity) * 100) / 100;
      const done = await courier.act(request.id, { action: "precio", itemId: item.id, unitPrice });
      if (!done) return;
    }
  };

  const pay = async () => {
    setLocalError(null);
    if (anyBought && !ticket) return setLocalError("Toma la foto del ticket o de la báscula.");
    await courier.actWithPhoto(request.id, { action: "pagar", stopId: stop.id, items: boughtLines(stop.items, entries), ticket: anyBought ? ticket : null });
  };

  const noneHere = () =>
    courier.actWithPhoto(request.id, { action: "pagar", stopId: stop.id, items: stop.items.map((item) => ({ id: item.id, status: "falta" as const, unitPrice: null })), ticket: null });

  return {
    entries,
    setBought: (itemId: string, bought: boolean) => setEntries({ ...entries, [itemId]: { ...entries[itemId], bought } }),
    setPaid: (itemId: string, paid: string) => setEntries({ ...entries, [itemId]: { ...entries[itemId], paid } }),
    setGrams: (itemId: string, grams: number, pricePerKilo: number) => setEntries({ ...entries, [itemId]: { bought: true, paid: String(priceFromGrams(grams, pricePerKilo)) } }),
    total: stopPaid(stop.items, entries),
    anyBought,
    needsSeal,
    outOfSeals,
    folio,
    setFolio,
    sealPhoto,
    setSealPhoto,
    ticket,
    setTicket,
    over,
    waiting,
    seal,
    askPrices,
    pay,
    noneHere,
    error: localError ?? courier.actionError,
  };
}
