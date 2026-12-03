"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { FileBarChart, X } from "lucide-react";

import { useAccountNotice } from "@/features/ventas/hooks/useAccountNotice";
import { useActiveTenant, usePermission } from "@/stores/useTenantStore";
import { pageSecondaryAction } from "@/components/admin/actionButtonClasses";
import { Skeleton } from "@/components/ui/Skeleton";

import { REPORT_OPENED_KEY, WEEK_REPORT_NOTICE } from "@/features/ventas/constants/weekReportLabels";
import { weekdayOf } from "@/features/ventas/helpers/commercialCalendar";
import { toMexicoDateStr } from "@/lib/dateBounds";

const noSubscription = () => () => {};

/** Monday and the report not opened yet today on this device. */
function readMondayUnseen(): boolean {
  const today = toMexicoDateStr(new Date().toISOString());
  if (weekdayOf(today) !== 1) return false;
  try {
    return localStorage.getItem(REPORT_OPENED_KEY) !== today;
  } catch {
    return false;
  }
}

function reportHref(slug: string): string {
  return `/dashboard/${encodeURIComponent(slug)}/reporte`;
}

function useReportInvite() {
  const tenant = useActiveTenant();
  const can = usePermission();
  const allowed = Boolean(tenant && can("money.read"));
  const notice = useAccountNotice(WEEK_REPORT_NOTICE, allowed);
  return { tenant, allowed, notice };
}

/** Business home, under the Studio invitation: the Monday report, until it is closed for good. */
export function WeekReportHomeBanner() {
  const { tenant, notice } = useReportInvite();
  if (notice.loading) return <Skeleton className="h-18.5 rounded-2xl" />;
  if (!notice.show || !tenant) return null;
  return (
    <section aria-labelledby="week-report-banner" className="flex items-center gap-3 rounded-2xl border border-border bg-surface py-3.5 pl-4 pr-1.5 sm:pr-3">
      <FileBarChart className="h-6.5 w-6.5 shrink-0 text-accent" aria-hidden />
      <div className="min-w-0 flex-1 whitespace-nowrap">
        <h2 id="week-report-banner" className="text-[17px] font-extrabold leading-snug text-foreground">Reporte listo</h2>
        <p className="text-[15px] leading-snug text-muted-foreground">Cada lunes, 7:00</p>
      </div>
      <Link href={reportHref(tenant.slug)} aria-label="Ver el reporte de la semana" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent/12 px-5 text-base font-extrabold text-accent-hover transition-colors hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:text-accent">
        Ver
      </Link>
      <button type="button" onClick={() => void notice.close()} aria-label="Cerrar aviso del reporte del lunes" className="-ml-2 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-border-soft/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">
        <X className="h-4.5 w-4.5" aria-hidden />
      </button>
    </section>
  );
}

/** In the home header once the banner is closed. */
export function WeekReportHomeLink() {
  const { tenant, allowed, notice } = useReportInvite();
  const fresh = useSyncExternalStore(noSubscription, readMondayUnseen, () => false);
  if (!tenant || !allowed || notice.loading || notice.show) return null;
  return (
    <Link href={reportHref(tenant.slug)} className={pageSecondaryAction}>
      <FileBarChart className="h-4 w-4" aria-hidden />
      Reporte
      {fresh ? <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">Nuevo</span> : null}
    </Link>
  );
}
