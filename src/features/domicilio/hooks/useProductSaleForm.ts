"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { KILO_GRAMS } from "@/features/domicilio/constants/deliveryGiros";
import { productFormSchema } from "@/features/domicilio/validations/businessSchemas";

import type { BusinessProduct, ProductFormValues, SaleSettings } from "@/features/domicilio/interfaces/business";
import type { SoldBy, SpecGroup } from "@/features/domicilio/interfaces/productSale";

const NEW_SALE: SaleSettings = { sold_by: "pieza", gram_options: [], by_money: false, weight_g: null, specs: [], allow_note: true };

/** A product and how it is sold (A07): pieces or kilos, the amounts offered and the questions the neighbor answers. */
export function useProductSaleForm(product: BusinessProduct | null, onSave: (values: ProductFormValues) => Promise<unknown>) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ProductFormValues>({
    resolver: yupResolver(productFormSchema),
    defaultValues: product
      ? { name: product.name, price: product.price, isPublic: product.isPublic, imageUrl: product.imageUrl, sale: product.sale }
      : { name: "", price: undefined as unknown as number, isPublic: true, imageUrl: null, sale: NEW_SALE },
  });
  const sale = form.watch("sale");

  function setSale(next: Partial<SaleSettings>) {
    form.setValue("sale", { ...form.getValues("sale"), ...next }, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  }

  function setSpecs(update: (specs: SpecGroup[]) => SpecGroup[]) {
    setSale({ specs: update(form.getValues("sale").specs) });
  }

  return {
    form,
    sale,
    setSoldBy: (soldBy: SoldBy) =>
      setSale(soldBy === "kilo" ? { sold_by: "kilo", gram_options: sale.gram_options.length ? sale.gram_options : [...KILO_GRAMS], weight_g: null } : { sold_by: soldBy, gram_options: [], by_money: false }),
    toggleGrams: (grams: number) =>
      setSale({ gram_options: sale.gram_options.includes(grams) ? sale.gram_options.filter((item) => item !== grams) : [...sale.gram_options, grams].sort((a, b) => a - b) }),
    setSale,
    addGroup: (label: string) => setSpecs((specs) => [...specs, { label: label.trim(), choices: [], multiple: false }]),
    removeGroup: (index: number) => setSpecs((specs) => specs.filter((_, at) => at !== index)),
    toggleMultiple: (index: number) => setSpecs((specs) => specs.map((group, at) => (at === index ? { ...group, multiple: !group.multiple } : group))),
    addChoice: (index: number, choice: string) =>
      setSpecs((specs) => specs.map((group, at) => (at === index && choice.trim() && !group.choices.includes(choice.trim()) ? { ...group, choices: [...group.choices, choice.trim()] } : group))),
    removeChoice: (index: number, choice: string) =>
      setSpecs((specs) => specs.map((group, at) => (at === index ? { ...group, choices: group.choices.filter((item) => item !== choice) } : group))),
    submit: form.handleSubmit(async (values) => {
      setError(null);
      try {
        await onSave(values);
      } catch (err) {
        setError(err instanceof Error ? err.message : "No pudimos guardar el producto.");
      }
    }),
    error,
    clearError: () => setError(null),
  };
}
