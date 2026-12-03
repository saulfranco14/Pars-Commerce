"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { STORE_QUANTITY_MAX } from "@/features/growth/constants/paraStore";
import { AD_FIELD_MAX } from "@/features/growth/constants/prospectAds";
import { orderFrom } from "@/features/growth/helpers/paraStore";
import { saveParaAdEdit } from "@/features/growth/services/adsClient";
import { saveParaColor, sendParaEvent } from "@/features/growth/services/paraClient";

import type { ParaStoreData, StoreItem } from "@/features/growth/interfaces/paraStore";

const SAVE_DELAY_MS = 700;

/** The sample store in the owner's hands: their color, their star product and price, and a test order. */
export function useParaStore(token: string, store: ParaStoreData) {
  // Without a photo there is no example to show: they say what they sell.
  const asksProduct = !store.photoUrl && store.starIsExample;
  const [color, setColorState] = useState(store.color);
  const [name, setNameState] = useState(asksProduct ? "" : store.star.name);
  const [price, setPriceState] = useState(asksProduct ? "" : String(store.star.price));
  const [quantities, setQuantities] = useState<number[]>(() => [1, ...store.items.map(() => 0)]);
  const reported = useRef(new Set<string>());
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; save: () => void } | null>(null);

  const items = useMemo<StoreItem[]>(() => [{ name: name.trim() || "Su producto", price: Number(price) || 0 }, ...store.items], [name, price, store.items]);
  const order = useMemo(() => orderFrom(items, quantities), [items, quantities]);

  // What they typed last is saved even if they move on before the pause ends.
  useEffect(() => () => {
    if (!pending.current) return;
    clearTimeout(pending.current.timer);
    pending.current.save();
  }, []);

  function once(key: string, send: () => void) {
    if (reported.current.has(key)) return;
    reported.current.add(key);
    send();
  }

  function saveLater(edit: { text: string; price: string }) {
    if (pending.current) clearTimeout(pending.current.timer);
    const save = () => {
      pending.current = null;
      void saveParaAdEdit(token, "prod", edit).catch(() => undefined);
    };
    pending.current = { save, timer: setTimeout(save, SAVE_DELAY_MS) };
  }

  return {
    color,
    asksProduct,
    name,
    price,
    items,
    quantities,
    order,
    setColor(value: string) {
      setColorState(value);
      once("color", () => sendParaEvent(token, "store_edited"));
      void saveParaColor(token, value).catch(() => undefined);
    },
    setName(value: string) {
      const next = value.slice(0, AD_FIELD_MAX.text);
      setNameState(next);
      once("text", () => sendParaEvent(token, "ad_edited", { payload: { kind: "prod", field: "text" } }));
      saveLater({ text: next, price });
    },
    setPrice(value: string) {
      const next = value.replace(/\D/g, "").replace(/^0+/, "").slice(0, AD_FIELD_MAX.price);
      setPriceState(next);
      once("price", () => sendParaEvent(token, "ad_edited", { payload: { kind: "prod", field: "price" } }));
      saveLater({ text: name, price: next });
    },
    change(index: number, by: 1 | -1) {
      setQuantities((current) => current.map((quantity, at) => (at === index ? Math.min(Math.max(quantity + by, 0), STORE_QUANTITY_MAX) : quantity)));
    },
    reportOrder() {
      sendParaEvent(token, "store_order", { payload: { total: order.total } });
    },
  };
}
