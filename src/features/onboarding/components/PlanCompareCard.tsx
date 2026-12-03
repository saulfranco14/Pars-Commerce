import { Check } from "lucide-react";

import { PLAN_PRESENTATION, planCapabilities } from "@/features/landing/constants/pricing";

import type { BillingPlan } from "@/features/billing/entitlements";

export function PlanCompareCard({ plan }: { plan: BillingPlan }) {
  const copy = PLAN_PRESENTATION[plan.code];
  return (
    <article className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-[17px] font-bold text-foreground">{plan.name}</h4>
        <p className="shrink-0 text-lg font-extrabold tabular-nums text-foreground">
          ${plan.amount_mxn.toLocaleString("es-MX")}
          <span className="text-sm font-medium text-muted-foreground"> al mes</span>
        </p>
      </div>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.fit}</p>
      <ul className="mt-3 grid gap-2">
        {planCapabilities(plan).slice(0, 2).map((capability) => (
          <li key={capability} className="flex gap-2 text-sm leading-5 text-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden />{capability}</li>
        ))}
      </ul>
    </article>
  );
}
