"use client";

import { useState } from "react";

import type { StorePage, StoreProduct } from "@/features/domicilio/interfaces/neighborhood";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** A business page: search inside it, its sections and which product sheet is up. */
export function useStoreView(page: StorePage) {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<string | null>(null);
  const [picked, setPicked] = useState<StoreProduct | null>(null);
  const words = plain(query).trim().split(/\s+/).filter(Boolean);
  const products = page.products.filter(
    (product) => (!section || product.subcatalogId === section) && words.every((word) => plain(`${product.name} ${product.description ?? ""}`).includes(word)),
  );
  return {
    query,
    setQuery,
    section,
    toggleSection: (id: string) => setSection((current) => (current === id ? null : id)),
    products,
    picked: picked ? { product: picked, businessName: page.business.name } : null,
    pick: setPicked,
    closeSheet: () => setPicked(null),
  };
}
