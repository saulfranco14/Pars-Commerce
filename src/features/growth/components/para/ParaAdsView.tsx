"use client";

import { useState } from "react";
import { MessageCircle, ShieldCheck } from "lucide-react";

import { useParaAds } from "@/features/growth/hooks/useParaAds";
import { useParaSession } from "@/features/growth/hooks/useParaSession";
import { TlacoLogo } from "@/components/brand/TlacoLogo";
import { MobileActionBar } from "@/components/layout/MobileActionBar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ParaAdEditSheet } from "@/features/growth/components/para/ParaAdEditSheet";
import { ParaAdFields } from "@/features/growth/components/para/ParaAdFields";
import { ParaAdsActions } from "@/features/growth/components/para/ParaAdsActions";
import { ParaAdTile } from "@/features/growth/components/para/ParaAdTile";
import { ParaSignupSheet } from "@/features/growth/components/para/ParaSignupSheet";
import { ParaStoreCard } from "@/features/growth/components/para/ParaStoreCard";
import { ParaZoneCard } from "@/features/growth/components/para/ParaZoneCard";

import { AD_KIND_LABEL } from "@/features/growth/constants/prospectAds";
import { sendParaEvent } from "@/features/growth/services/paraClient";

import type { AdKind } from "@/features/growth/interfaces/prospectAds";
import type { ParaAdsViewProps } from "@/features/growth/interfaces/paraAds";

const DESKTOP_QUERY = "(min-width: 1024px)";

/** «Sus anuncios están listos»: four gift ads the owner edits, downloads and shares without an account. */
export function ParaAdsView({ token, data }: ParaAdsViewProps) {
  useParaSession(token);
  const page = useParaAds(token, data);
  const [signupOpen, setSignupOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  if (page.removed) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-5 py-10 text-center">
        <TlacoLogo size="md" className="mx-auto" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Listo, quitamos sus datos</h1>
        <p className="text-base text-muted-foreground">No le volveremos a escribir. Gracias por avisarnos.</p>
      </main>
    );
  }

  function pick(kind: AdKind) {
    page.select(kind);
    if (!window.matchMedia(DESKTOP_QUERY).matches) setEditing(true);
  }

  function openSignup() {
    setSignupOpen(true);
  }

  function openZone() {
    sendParaEvent(token, "zone_opened");
    openSignup();
  }

  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border-soft bg-surface">
        <div className="mx-auto flex min-h-14 max-w-5xl items-center px-4 sm:px-6 lg:min-h-16">
          <TlacoLogo size="sm" />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-3 px-4 pb-4 pt-5 sm:px-6 lg:justify-start lg:gap-6 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="grid min-w-0 flex-1 basis-96 gap-1">
            <h1 className="text-3xl font-bold tracking-tight text-balance lg:text-4xl">{data.store ? "Así queda su tienda" : "Sus 4 anuncios están listos"}</h1>
            {data.store ? (
              <p className="text-base text-muted-foreground">Aquí le piden y pasan a recoger ya pagado. De regalo, sus 4 anuncios.</p>
            ) : (
              <p className="text-base text-muted-foreground">
                <span className="lg:hidden">Toque uno para cambiarle el texto o el precio.</span>
                <span className="hidden lg:inline">Para su Estado de WhatsApp. Elija uno y cámbiele el texto o el precio.</span>
              </p>
            )}
          </div>
          <div className="hidden lg:block">
            <ParaAdsActions page={page} placement="header" onSave={openSignup} />
          </div>
        </div>

        {data.store ? <ParaStoreCard name={data.prefill.businessName || data.giroLabel} store={data.store} /> : null}

        <section data-para-section="anuncios" aria-label="Sus anuncios" className={`grid lg:grid-cols-4 lg:gap-5 ${data.store ? "grid-cols-4 gap-2" : "grid-cols-2 gap-2.5"}`}>
          {page.ads.map((ad) => (
            <ParaAdTile key={ad.kind} ad={ad} selected={page.selected === ad.kind} onPick={() => pick(ad.kind)} />
          ))}
        </section>

        <div className="hidden items-end gap-5 rounded-2xl border border-border bg-surface p-5 lg:flex">
          <div className="grid shrink-0 gap-0.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cambiando</span>
            <span className="flex min-h-12 items-center text-base font-bold">{AD_KIND_LABEL[page.selected]}</span>
          </div>
          <ParaAdFields page={page} />
        </div>

        <div className="grid gap-3 lg:grid-cols-2 lg:items-center lg:gap-5">
          {data.zone ? <ParaZoneCard zone={data.zone} onOpen={openZone} /> : null}
          <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm text-muted-foreground lg:grid lg:justify-start lg:gap-2 lg:px-5">
            <p className="flex min-h-11 items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
              <span className="hidden lg:inline">No usamos fotos de su negocio.</span>
              <button type="button" onClick={() => setConfirmRemove(true)} className="cursor-pointer font-semibold text-foreground underline underline-offset-2">
                ¿No es suyo? Quitar mis datos
              </button>
            </p>
            {data.helpUrl ? (
              <a href={data.helpUrl} target="_blank" rel="noopener noreferrer" data-para-action="help:final" className="inline-flex min-h-11 items-center gap-2 font-semibold text-foreground">
                <MessageCircle className="h-4 w-4" aria-hidden />
                {data.sender ? `¿Dudas? Escríbale a ${data.sender.firstName}` : "¿Dudas? Escríbanos"}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <MobileActionBar sticky className="lg:hidden">
        <ParaAdsActions page={page} placement="bar" onSave={openSignup} />
      </MobileActionBar>

      <ParaAdEditSheet page={page} isOpen={editing} onClose={() => setEditing(false)} />
      <ParaSignupSheet token={token} data={data} isOpen={signupOpen} onClose={() => setSignupOpen(false)} />
      <ConfirmDialog
        isOpen={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={async () => {
          await page.removeData();
          setConfirmRemove(false);
        }}
        title="¿Quitamos sus datos?"
        description="Borramos esta página y lo que cambió, y no le volvemos a escribir por ningún medio."
        confirmLabel="Quitar"
        variant="danger"
        loading={page.busy === "remove"}
      />
    </main>
  );
}
