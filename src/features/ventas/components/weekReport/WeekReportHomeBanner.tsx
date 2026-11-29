"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck, FileBarChart, X } from "lucide-react";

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
  if (notice.loading) return <Skeleton className="h-64 rounded-3xl sm:h-44" />;
  if (!notice.show || !tenant) return null;
  return (
    <section aria-labelledby="week-report-banner" className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-accent to-blue-800 p-5 text-white shadow-lg sm:p-6">
      <button type="button" onClick={() => void notice.close()} aria-label="Cerrar aviso del reporte del lunes" className="absolute top-3 right-3 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white">
        <X className="h-5 w-5" aria-hidden />
      </button>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <div className="min-w-0 flex-1 pr-10 sm:pr-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold">
            <CalendarCheck className="h-3.5 w-3.5" aria-hidden />
            Nuevo · cada lunes
          </span>
          <h2 id="week-report-banner" className="mt-3 text-2xl font-bold tracking-tight text-balance">Su reporte de la semana ya está listo</h2>
          <p className="mt-1.5 max-w-xl text-sm text-white/85 sm:text-base">Cuánto vendió, si abrió alguien cerca y por qué subió o bajó. En 4 pantallas, cada lunes a las 7:00.</p>
        </div>
        <Link href={reportHref(tenant.slug)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 text-base font-bold text-blue-700 shadow-md transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:mr-10 sm:w-auto">
          Ver
          <ArrowRight className="h-5 w-5" aria-hidden />
        </Link>
      </div>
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
