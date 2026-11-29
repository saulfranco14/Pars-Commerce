import { apiFetch } from "@/services/apiFetch";

import type { ExpensesFormValues } from "@/features/ventas/validations/expensesFields";
import type { WeekReportView } from "@/features/ventas/interfaces/weekReport";

export const weekReportKey = (tenantId: string) => `/api/tenants/${tenantId}/week-report`;
export const weekReportByIdKey = (tenantId: string, reportId: string) => `/api/tenants/${tenantId}/week-report/${reportId}`;
export const expensesKey = (tenantId: string) => `/api/tenants/${tenantId}/expenses`;
export const noticesKey = "/api/me/notices";

export async function refreshWeekReport(tenantId: string): Promise<WeekReportView> {
  return (await apiFetch(weekReportKey(tenantId), { method: "POST" })) as WeekReportView;
}

export async function setTaskDone(tenantId: string, reportId: string, done: boolean): Promise<{ taskDoneAt: string | null }> {
  return (await apiFetch(weekReportByIdKey(tenantId, reportId), { method: "PATCH", body: JSON.stringify({ taskDone: done }) })) as { taskDoneAt: string | null };
}

export async function saveExpenses(tenantId: string, values: ExpensesFormValues): Promise<ExpensesFormValues> {
  return (await apiFetch(expensesKey(tenantId), { method: "PUT", body: JSON.stringify(values) })) as ExpensesFormValues;
}

export async function dismissNotice(key: string): Promise<void> {
  await apiFetch(noticesKey, { method: "POST", body: JSON.stringify({ key }) });
}
