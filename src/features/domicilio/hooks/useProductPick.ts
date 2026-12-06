"use client";

import { useState } from "react";

import { useNeighborList } from "@/features/domicilio/hooks/useNeighborList";
import { MONEY_PRESETS } from "@/features/domicilio/constants/neighbor";
import { MAX_PIECES, lineDetail, priceListLine } from "@/features/domicilio/helpers/listLine";
import { priceLimit } from "@/features/domicilio/helpers/pricing";

import type { PickMode } from "@/features/domicilio/interfaces/neighborComponents";
import type { StoreProduct } from "@/features/domicilio/interfaces/neighborhood";
import type { ChosenSpec } from "@/features/domicilio/interfaces/productSale";

/** What the neighbor is choosing in the product sheet, priced as the server will price it. */
export function useProductPick(product: StoreProduct, onAdded: () => void) {
  const list = useNeighborList();
  const { sale } = product;
  const byKilo = sale.sold_by === "kilo";
  const [mode, setMode] = useState<PickMode>("peso");
  const [grams, setGrams] = useState<number | null>(sale.gram_options.includes(1000) ? 1000 : (sale.gram_options[0] ?? null));
  const [money, setMoney] = useState<number | null>(MONEY_PRESETS.includes(20) ? 20 : MONEY_PRESETS[0]);
  // null while a preset is chosen; the typed text once «Otro» is open.
  const [otherGrams, setOtherGrams] = useState<string | null>(null);
  const [otherMoney, setOtherMoney] = useState<string | null>(null);
  const [pieces, setPieces] = useState(1);
  const [chosen, setChosen] = useState<ChosenSpec[]>([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const amount = !byKilo
    ? {}
    : mode === "dinero"
      ? { money: otherMoney !== null ? Number(otherMoney.replace(",", ".")) || null : money }
      : { grams: otherGrams !== null ? Math.round(Number(otherGrams)) || null : grams };
  const priced = priceListLine(sale, product.price, { ...amount, specs: chosen, note });
  const quantity = byKilo ? 1 : pieces;
  const total = priced.ok ? priced.line.unitPrice * quantity : null;

  const toggle = (label: string, choice: string, multiple: boolean) =>
    setChosen((current) => {
      const picked = current.some((item) => item.label === label && item.choice === choice);
      if (multiple) return picked ? current.filter((item) => !(item.label === label && item.choice === choice)) : [...current, { label, choice }];
      return [...current.filter((item) => item.label !== label), { label, choice }];
    });

  const add = async () => {
    if (!priced.ok) return setError(priced.message);
    setSaving(true);
    setError(null);
    try {
      await list.add({ tenantId: product.tenantId, productId: product.id, quantity, ...amount, specs: chosen, note: note.trim() || null });
      onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos agregarlo. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return {
    byKilo,
    mode,
    setMode: (next: PickMode) => {
      setMode(next);
      setError(null);
    },
    grams,
    pickGrams: (value: number) => {
      setGrams(value);
      setOtherGrams(null);
    },
    otherGrams,
    setOtherGrams,
    money,
    pickMoney: (value: number) => {
      setMoney(value);
      setOtherMoney(null);
    },
    otherMoney,
    setOtherMoney,
    pieces,
    setPieces: (value: number) => setPieces(Math.min(MAX_PIECES, Math.max(1, value))),
    isChosen: (label: string, choice: string) => chosen.some((item) => item.label === label && item.choice === choice),
    toggle,
    note,
    setNote,
    total,
    /** What the footer says: the pick, or what is still missing. */
    summary: priced.ok ? lineDetail(priced.line) || `${quantity} ${quantity === 1 ? "pieza" : "piezas"}` : priced.message,
    complete: priced.ok,
    /** The most a weighed line can cost before the neighbor is asked. */
    limit: priced.ok && priced.line.grams && !priced.line.money ? priceLimit(priced.line.unitPrice) : null,
    add,
    saving,
    error,
  };
}
