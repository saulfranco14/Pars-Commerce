"use client";

import { useEffect, useState } from "react";
import { BookOpen, FileBarChart, History, RefreshCw } from "lucide-react";

import { useWeekReport } from "@/features/ventas/hooks/useWeekReport";
import { markReportSeen } from "@/features/ventas/hooks/useReportSeen";
import { usePermission } from "@/stores/useTenantStore";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Notification } from "@/components/ui/Notification";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { ExpensesSheet } from "@/features/ventas/components/weekReport/ExpensesSheet";
import { WeekReportFull } from "@/features/ventas/components/weekReport/WeekReportFull";
import { WeekReportGuide } from "@/features/ventas/components/weekReport/WeekReportGuide";
import { WeekReportHistory } from "@/features/ventas/components/weekReport/WeekReportHistory";
import { dayLabel } from "@/features/ventas/components/weekReport/WeekReportBars";

import { GUIDE_SEEN_KEY, REPORT_OPENED_KEY } from "@/features/ventas/constants/weekReportLabels";
import { toMexicoDateStr } from "@/lib/dateBounds";

function readSeen(): string | null {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY);
  } catch {
    return null;
  }
}

function markSeen(id: string) {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, id);
  } catch {
    /* storage blocked: the guide shows again next time */
  }
}

function refreshText(left: number, nextIsComplete: boolean): string {
  if (!left) return "Ya usó sus 2 actualizaciones de esta semana. El lunes sale el nuevo.";
  const next = nextIsComplete ? "Esta trae todo nuevo: sus ventas hasta hoy, Google Maps, su zona y lo que pasa afuera." : "Esta pone sus números al día; la zona y el «por qué» se quedan como en el último reporte completo.";
  return `Le ${left === 1 ? "queda 1" : `quedan ${left}`} esta semana. ${next}`;
}

/** «Reporte del lunes» in Ventas: the four-screen guide first, the full report behind «Completo». */
export function WeekReportPanel({ tenantId, tenantSlug }: { tenantId: string; tenantSlug: string }) {
  const report = useWeekReport(tenantId);
  const can = usePermission();
  const [mode, setMode] = useState<"guide" | "full">("full");
  const [confirming, setConfirming] = useState(false);
  const [expensesOpen, setExpensesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const current = report.report;

  useEffect(markReportSeen, []);

  useEffect(() => {
    if (!current || report.showingOlder) return;
    setMode(readSeen() === current.id ? "full" : "guide");
    try {
      localStorage.setItem(REPORT_OPENED_KEY, toMexicoDateStr(new Date().toISOString()));
    } catch {
      /* storage blocked: the Monday label stays until the next visit */
    }
  }, [current, report.showingOlder]);

  function finishGuide() {
    if (current) markSeen(current.id);
    setMode("full");
  }

  async function confirmRefresh() {
    const ok = await report.refresh();
    setConfirming(false);
    if (ok) setToast("Su reporte está al día.");
  }

  if (report.loading) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label="Cargando su reporte">
        <Skeleton className="h-24 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
        <p className="text-center text-sm text-muted-foreground">Si es su primer reporte, lo estamos armando con sus ventas, su zona y Google Maps. Tarda menos de un minuto.</p>
      </div>
    );
  }
  if (report.error || !report.view) return <Notification tone="error" message="No pudimos cargar su reporte. Recargue la página." />;
  const { view } = report;
  const left = view.refreshesLeft;

  return (
    <section id="reporte" aria-labelledby="week-report-title" className="grid scroll-mt-20 gap-4">
      <div className="grid gap-3 sm:flex sm:items-end sm:justify-between">
        <div className="grid gap-0.5">
          <h2 id="week-report-title" className="inline-flex items-center gap-2 text-lg font-bold text-foreground"><FileBarChart className="h-5 w-5 text-accent" aria-hidden />Reporte del lunes</h2>
          <p className="text-xs text-muted-foreground">Sale cada lunes a las 7:00. {left ? `Le ${left === 1 ? "queda 1 actualización" : `quedan ${left} actualizaciones`} esta semana.` : "Ya usó sus actualizaciones de esta semana."}</p>
        </div>
        <div className={actionPair}>
          {mode === "full" && current && current.payload.guide.length ? (
            <button type="button" onClick={() => setMode("guide")} className={adminActionButtonSecondary}><BookOpen className="h-4 w-4" aria-hidden />Guía</button>
          ) : (
            <button type="button" onClick={() => setHistoryOpen(true)} className={adminActionButtonSecondary}><History className="h-4 w-4" aria-hidden />Anteriores</button>
          )}
          <button type="button" onClick={() => setConfirming(true)} disabled={!left || view.building || report.refreshing} className={adminActionButtonPrimary}>
            <RefreshCw className={`h-4 w-4 ${report.refreshing || view.building ? "motion-safe:animate-spin" : ""}`} aria-hidden />
            {report.refreshing || view.building ? "Armando…" : "Actualizar"}
          </button>
        </div>
      </div>

      {report.refreshError ? <Notification tone="error" message={report.refreshError} onDismiss={report.clearRefreshError} /> : null}
      {report.showingOlder && current ? (
        <Notification tone="info" message={`Está viendo el reporte del ${dayLabel(current.payload.period.from)} al ${dayLabel(current.payload.period.to)}.`} onDismiss={report.backToLatest} />
      ) : null}
      {report.olderLoading ? <Skeleton className="h-64 rounded-3xl" /> : null}

      {!current ? (
        view.building || report.refreshing ? (
          <div className="grid gap-3" aria-busy="true"><Skeleton className="h-24 rounded-3xl" /><p className="text-sm text-muted-foreground">Estamos revisando sus ventas, su zona y Google Maps. Tarda menos de un minuto.</p></div>
        ) : (
          <div className="grid gap-2 rounded-3xl border border-border bg-surface p-4 sm:p-6">
            <p className="text-base font-bold text-foreground">Su primer reporte sale el lunes a las 7:00</p>
            <p className="text-sm text-muted-foreground">Si no quiere esperar, tóquele a «Actualizar» y lo armamos ahorita con sus ventas, su zona y lo que pasa afuera.</p>
          </div>
        )
      ) : mode === "guide" && current.payload.guide.length ? (
        <WeekReportGuide steps={current.payload.guide} action={current.payload.task?.action ?? null} onComplete={finishGuide} />
      ) : (
        <WeekReportFull
          report={current}
          tenantSlug={tenantSlug}
          located={view.located}
          canEditExpenses={can("settings.write")}
          onExpenses={() => setExpensesOpen(true)}
          onToggleTask={() => void report.toggleTask(current)}
        />
      )}

      {mode === "full" && current && view.history.length ? (
        <button type="button" onClick={() => setHistoryOpen(true)} className="justify-self-start text-sm font-semibold text-muted-foreground underline underline-offset-2 hover:text-foreground">Reportes anteriores</button>
      ) : null}

      <ConfirmDialog
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => void confirmRefresh()}
        title="¿Actualizar su reporte?"
        description={refreshText(left, view.nextIsComplete)}
        confirmLabel="Actualizar"
        loading={report.refreshing}
        icon={RefreshCw}
      />
      <ExpensesSheet tenantId={tenantId} isOpen={expensesOpen} onClose={() => setExpensesOpen(false)} onSaved={() => setToast("Gastos guardados. Su próximo reporte ya los usa.")} />
      <WeekReportHistory isOpen={historyOpen} history={view.history} onClose={() => setHistoryOpen(false)} onPick={report.openOlder} />
      {toast ? <Toast message={toast} tone="success" onDone={() => setToast(null)} /> : null}
    </section>
  );
}
