"use client";

import { useEffect } from "react";
import useSWR from "swr";

import { useSchemaForm } from "@/lib/forms/useSchemaForm";
import { swrFetcher } from "@/lib/swrFetcher";
import { expensesKey, saveExpenses } from "@/features/ventas/services/weekReportClientService";
import { expensesFields } from "@/features/ventas/validations/expensesFields";

import type { ExpensesFormValues } from "@/features/ventas/validations/expensesFields";

/** «Gastos del mes», prefilled with what the business saved before. */
export function useExpensesForm(tenantId: string | null, isOpen: boolean, onSaved: () => void) {
  const saved = useSWR<{ expenses: ExpensesFormValues | null }>(tenantId && isOpen ? expensesKey(tenantId) : null, swrFetcher, { revalidateOnFocus: false });
  const form = useSchemaForm<ExpensesFormValues>(expensesFields, async (values) => {
    if (!tenantId) return;
    const stored = await saveExpenses(tenantId, { monthlyFixed: Number(values.monthlyFixed), costPercent: Number(values.costPercent), openDays: Number(values.openDays) });
    await saved.mutate({ expenses: stored }, { revalidate: false });
    onSaved();
  });
  const { reset } = form;

  useEffect(() => {
    if (isOpen && saved.data) reset(saved.data.expenses ?? { costPercent: 50, openDays: 26 });
  }, [isOpen, saved.data, reset]);

  return { ...form, loadingSaved: saved.isLoading };
}
