"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, MessageCircle } from "lucide-react";

import { ShopFront } from "@/components/opening/ShopFront";
import { Notification } from "@/components/ui/Notification";
import { PlanWelcomeSheet } from "@/features/onboarding/components/PlanWelcomeSheet";

import { openingColors } from "@/lib/opening/openingColors";

import type { StoreOpenScreenProps } from "@/types/opening";

const tile = "flex min-h-21 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-surface text-[15px] font-bold text-foreground transition hover:bg-border-soft/60 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const enter = "inline-flex min-h-14.5 w-full cursor-pointer items-center justify-center rounded-2xl bg-accent-hover px-6 text-lg font-extrabold text-white dark:bg-accent transition active:scale-[0.99] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent";

/** Orders are open: the owner's shop with its lights on, and how to send it to their customers. */
export function StoreOpenScreen({ name, themeColor, sitePath, enterHref, showPlan }: StoreOpenScreenProps) {
  const { color } = openingColors(themeColor);
  const [planOpen, setPlanOpen] = useState(false);
  const [copy, setCopy] = useState<"done" | "failed" | null>(null);
  const url = `${window.location.origin}${sitePath}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <main className="grid min-h-dvh grid-rows-[minmax(16rem,1fr)_auto] bg-surface text-foreground lg:grid-cols-2 lg:grid-rows-1">
      <div className="flex min-h-0 items-end justify-center px-5 pt-10 lg:order-2 lg:px-12" style={{ backgroundColor: color }}>
        <ShopFront open name={name} color={color} className="block max-h-[42dvh] w-full max-w-87.5 lg:max-h-[78dvh] lg:max-w-160" />
      </div>
      <div className="mx-auto grid w-full max-w-lg content-center gap-6 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-7 lg:gap-8 lg:px-8">
        <div className="grid gap-2.5 text-center lg:text-left">
          <h1 className="text-[2.125rem] font-extrabold leading-[1.05] tracking-[-0.03em] text-balance lg:text-5xl">Ya recibes pedidos</h1>
          <p className="text-[17px] leading-normal text-balance text-muted-foreground">Manda tu tienda a tus clientes. Aquí te llegan sus pedidos.</p>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <a href={`https://wa.me/?text=${encodeURIComponent(`Haz tu pedido en ${name}: ${url}`)}`} target="_blank" rel="noopener noreferrer" className={tile}>
            <MessageCircle className="h-6 w-6 text-emerald-700 dark:text-emerald-300" aria-hidden />
            WhatsApp
          </a>
          <button type="button" onClick={() => void copyLink()} className={tile}>
            {copy === "done" ? <Check className="h-6 w-6 text-emerald-700 dark:text-emerald-300" aria-hidden /> : <Copy className="h-6 w-6 text-accent" aria-hidden />}
            <span aria-live="polite">{copy === "done" ? "Copiado" : "Copiar"}</span>
          </button>
          <a href={sitePath} target="_blank" rel="noopener noreferrer" className={tile}>
            <ExternalLink className="h-6 w-6 text-accent" aria-hidden />
            Ver
          </a>
        </div>
        {copy === "failed" ? <Notification tone="info" message={`Copia tu link: ${url}`} /> : null}
        {showPlan ? (
          <button type="button" onClick={() => setPlanOpen(true)} className={enter}>Entrar</button>
        ) : (
          <Link href={enterHref} className={enter}>Entrar</Link>
        )}
      </div>
      {showPlan ? <PlanWelcomeSheet isOpen={planOpen} enterHref={enterHref} onClose={() => setPlanOpen(false)} /> : null}
    </main>
  );
}
