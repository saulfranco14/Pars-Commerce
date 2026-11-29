"use client";

import { useState } from "react";
import useSWR from "swr";

import { swrFetcher } from "@/lib/swrFetcher";
import { refreshWeekReport, setTaskDone, weekReportByIdKey, weekReportKey } from "@/features/ventas/services/weekReportClientService";

import type { WeekReportRow, WeekReportView } from "@/features/ventas/interfaces/weekReport";

/** The Monday report: the newest one, «Actualizar», the task checkbox and older weeks. */
export function useWeekReport(tenantId: string | null) {
  const view = useSWR<WeekReportView>(tenantId ? weekReportKey(tenantId) : null, swrFetcher, { revalidateOnFocus: false });
  const [historyId, setHistoryId] = useState<string | null>(null);
  const older = useSWR<WeekReportRow>(tenantId && historyId ? weekReportByIdKey(tenantId, historyId) : null, swrFetcher, { revalidateOnFocus: false });
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  async function refresh(): Promise<boolean> {
    if (!tenantId) return false;
    setRefreshing(true);
    setRefreshError(null);
    try {
      await view.mutate(await refreshWeekReport(tenantId), { revalidate: false });
      setHistoryId(null);
      return true;
    } catch (error) {
      setRefreshError(error instanceof Error ? error.message : "No pudimos actualizar su reporte.");
      return false;
    } finally {
      setRefreshing(false);
    }
  }

  async function toggleTask(report: WeekReportRow) {
    if (!tenantId) return;
    const done = !report.taskDoneAt;
    const { taskDoneAt } = await setTaskDone(tenantId, report.id, done);
    if (view.data?.report?.id === report.id) await view.mutate({ ...view.data, report: { ...report, taskDoneAt } }, { revalidate: false });
    if (older.data?.id === report.id) await older.mutate({ ...older.data, taskDoneAt }, { revalidate: false });
  }

  const showingOlder = Boolean(historyId && older.data);
  return {
    view: view.data,
    loading: view.isLoading,
    error: view.error as Error | undefined,
    report: showingOlder ? older.data! : view.data?.report ?? null,
    showingOlder,
    olderLoading: Boolean(historyId) && older.isLoading,
    openOlder: setHistoryId,
    backToLatest: () => setHistoryId(null),
    refresh,
    refreshing,
    refreshError,
    clearRefreshError: () => setRefreshError(null),
    toggleTask,
    reload: () => view.mutate(),
  };
}
