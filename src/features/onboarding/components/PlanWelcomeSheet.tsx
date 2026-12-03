"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { BarChart3, Check, QrCode, Store, X } from "lucide-react";

import { FormSheet } from "@/components/ui/FormSheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { PlanCompareCard } from "@/features/onboarding/components/PlanCompareCard";

import { swrFetcher } from "@/lib/swrFetcher";

import type { BillingPlan } from "@/features/billing/entitlements";
import type { PlanWelcomeSheetProps } from "@/types/opening";

const INCLUDED = ["Tienda, catálogo y pedidos", "Sin tarjeta ni cobro automático", "Cambias de plan sin perder datos"];
const LATER = [
  { icon: Store, text: "Varias sucursales" },
  { icon: QrCode, text: "Más mesas y un kiosco" },
  { icon: BarChart3, text: "Reportes y seguimiento" },
];
const action = "inline-flex min-h-13.5 cursor-pointer items-center justify-center rounded-2xl px-4 text-[17px] transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** What the Free plan already gives, before the first visit to the panel. */
export function PlanWelcomeSheet({ isOpen, enterHref, onClose }: PlanWelcomeSheetProps) {
  const [comparing, setComparing] = useState(false);
  const compareRef = useRef<HTMLDivElement | null>(null);
  const { data: plans, isLoading } = useSWR<BillingPlan[]>(isOpen ? "/api/public/billing-plans" : null, swrFetcher);
  const paidPlans = (plans ?? []).filter((plan) => plan.code !== "free");

  useEffect(() => {
    if (comparing) compareRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [comparing]);

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Empiezas en Gratis"
      hideHeader
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" aria-expanded={comparing} onClick={() => setComparing((current) => !current)} className={`${action} border border-border bg-surface font-bold text-foreground hover:bg-border-soft/60`}>
            {comparing ? "Ocultar" : "Comparar"}
          </button>
          <Link href={enterHref} className={`${action} bg-accent-hover font-extrabold text-white dark:bg-accent`}>Entrar</Link>
        </div>
      }
    >
      <div className="grid gap-6 pb-2 pt-1 md:pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2 id="form-sheet-title" className="text-xl font-bold leading-tight text-foreground">Empiezas en Gratis</h2>
            <p className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-[4rem] font-extrabold leading-none tracking-[-0.05em] text-foreground">$0</span>
              <span className="text-lg font-semibold text-muted-foreground">al mes</span>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border text-foreground hover:bg-border-soft/60">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <ul className="grid gap-3.5 text-[17px] font-semibold text-foreground">
          {INCLUDED.map((text) => (
            <li key={text} className="flex items-center gap-3"><Check className="h-5.5 w-5.5 shrink-0 text-emerald-700 dark:text-emerald-300" strokeWidth={2.8} aria-hidden />{text}</li>
          ))}
        </ul>

        <section className="border-t border-border pt-5">
          <h3 className="mb-2 text-lg font-extrabold tracking-tight text-foreground">Cuando crezcas</h3>
          <ul className="text-[17px] text-foreground">
            {LATER.map(({ icon: Icon, text }) => (
              <li key={text} className="flex min-h-12 items-center gap-3.5"><Icon className="h-6 w-6 shrink-0 text-accent" aria-hidden />{text}</li>
            ))}
          </ul>
        </section>

        {comparing ? (
          <div ref={compareRef} className="grid scroll-mt-4 gap-3">
            {isLoading ? [0, 1, 2].map((index) => <Skeleton key={index} className="h-36 rounded-2xl" />) : paidPlans.map((plan) => <PlanCompareCard key={plan.code} plan={plan} />)}
          </div>
        ) : null}
      </div>
    </FormSheet>
  );
}
