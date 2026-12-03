"use client";

import { adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { PARA_PAGE_LABEL, PARA_PAGES } from "@/features/growth/constants/paraPages";
import { TEMPLATE_STEPS } from "@/features/growth/constants/templateVariables";
import { templatePage } from "@/features/growth/helpers/paraPages";
import { templateGist } from "@/features/growth/helpers/templateGist";

import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { TemplatePagesCardProps } from "@/features/growth/interfaces/template";

const ROWS = ["m1", "seguimiento", "vio_tienda", "si", "objecion_whatsapp", "objecion_tiempo", "objecion_costo", "post_visita", "ultimo"] as const;

/** Each message with the page it opens; changing one applies to everyone from the next message on. */
export function TemplatePagesCard({ templates, busy, onPage, onEdit }: TemplatePagesCardProps) {
  return (
    <section aria-label="A dónde lleva cada mensaje" className="divide-y divide-border-soft overflow-hidden rounded-2xl border border-border bg-surface">
      {ROWS.map((step) => {
        const live = templates.filter((template) => template.channel === "whatsapp" && !template.giro && template.step === step && template.status === "active");
        if (!live.length) return null;
        const label = TEMPLATE_STEPS.whatsapp.find((option) => option.value === step)?.label ?? step;
        return (
          <div key={step} className="grid items-center gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:gap-6 sm:px-5">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-foreground">{label}</h3>
                <button type="button" onClick={() => onEdit(step)} aria-label={`Editar: ${label}`} className={`${adminActionButtonText} -my-2 text-accent`}>Editar</button>
              </div>
              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{templateGist(live[0].body)}</p>
            </div>
            <label className="grid gap-1 text-[13px] font-semibold text-muted-foreground">
              Lleva a
              <select
                value={templatePage(live[0]) ?? ""}
                disabled={busy}
                onChange={(event) => onPage(live.map((template) => template.id), event.target.value as ParaPage)}
                className="input-form min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-[15px] font-semibold text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {PARA_PAGES.map((page) => <option key={page} value={page}>{PARA_PAGE_LABEL[page]}</option>)}
              </select>
            </label>
          </div>
        );
      })}
    </section>
  );
}
