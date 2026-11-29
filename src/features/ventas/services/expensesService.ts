import "server-only";

import { expensesFields } from "@/features/ventas/validations/expensesFields";
import { buildYupSchema } from "@/lib/forms/fieldSchema";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExpensesFormValues } from "@/features/ventas/validations/expensesFields";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const schema = buildYupSchema(expensesFields);

export async function getExpenses(admin: SupabaseClient, tenantId: string): Promise<ServiceResult<ExpensesFormValues | null>> {
  const { data, error } = await admin.from("tenant_expenses").select("monthly_fixed, cost_ratio, open_days").eq("tenant_id", tenantId).maybeSingle();
  if (error) return { ok: false, error: { code: "internal", message: error.message } };
  return { ok: true, data: data ? { monthlyFixed: Number(data.monthly_fixed), costPercent: Math.round(Number(data.cost_ratio) * 100), openDays: Number(data.open_days) } : null };
}

/** Same rules as the form, checked again on the server. */
export async function saveExpenses(admin: SupabaseClient, tenantId: string, actorId: string, body: unknown): Promise<ServiceResult<ExpensesFormValues>> {
  let values: ExpensesFormValues;
  try {
    values = (await schema.validate(body, { stripUnknown: true })) as ExpensesFormValues;
  } catch (error) {
    return { ok: false, error: { code: "validation", message: error instanceof Error ? error.message : "Revise los datos." } };
  }
  const { error } = await admin.from("tenant_expenses").upsert({
    tenant_id: tenantId,
    monthly_fixed: values.monthlyFixed,
    cost_ratio: values.costPercent / 100,
    open_days: values.openDays,
    updated_by: actorId,
    updated_at: new Date().toISOString(),
  }, { onConflict: "tenant_id" });
  if (error) return { ok: false, error: { code: "internal", message: error.message } };
  return { ok: true, data: values };
}
