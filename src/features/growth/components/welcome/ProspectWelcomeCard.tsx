"use client";

import Link from "next/link";
import { Camera, CheckCircle2, Download, ExternalLink, MapPin, Share2, X } from "lucide-react";

import { useProspectWelcome } from "@/features/growth/hooks/useProspectWelcome";
import { actionPair, adminActionButtonIcon, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { Notification } from "@/components/ui/Notification";

import { AD_KIND_LABEL } from "@/features/growth/constants/prospectAds";

/** Home card of a business that came from its gift ads or a flyer: its store is up, its own photo next, then share. */
export function ProspectWelcomeCard() {
  const { tenant, welcome, imageUrl, close, download, share, busy, notice, clearNotice } = useProspectWelcome();
  if (!tenant || !welcome) return null;
  const base = `/dashboard/${encodeURIComponent(tenant.slug)}`;
  const storePath = tenant.site_slug ? `/sitio/${tenant.site_slug}` : null;
  const steps = ["Tienda armada", "Foto de lo que más vende", "Compártala en su Estado"];

  return (
    <section aria-labelledby="prospect-welcome-title" className="relative grid gap-4 rounded-3xl border border-border bg-surface p-4 sm:p-6">
      <button type="button" onClick={close} aria-label="Cerrar sus anuncios de regalo" className={`${adminActionButtonIcon} absolute right-3 top-3 border-transparent`}>
        <X className="h-4 w-4" aria-hidden />
      </button>
      <div className="grid gap-1 pr-12">
        <h2 id="prospect-welcome-title" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {welcome.displayName ? `Listo, ${welcome.displayName}` : "Sus anuncios están listos"}
        </h2>
        <p className="text-sm text-muted-foreground">Su tienda ya está en línea. Sus 4 anuncios ya no llevan la marca de muestra.</p>
      </div>

      <ol className="grid grid-cols-3 gap-2 text-xs font-semibold sm:text-sm" aria-label="Sus pasos">
        {steps.map((step, index) => (
          <li key={step} className={`flex items-center gap-1.5 rounded-xl px-2 py-2 ${index === 0 ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : index === 1 ? "bg-accent/10 text-accent" : "bg-border-soft/60 text-muted-foreground"}`}>
            {index === 0 ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> : <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current text-[10px] tabular-nums">{index + 1}</span>}
            <span className="min-w-0">{step}</span>
          </li>
        ))}
      </ol>

      <div className="grid content-between gap-3 rounded-2xl bg-accent/5 p-4">
        <div className="grid gap-1">
          <p className="text-base font-bold text-foreground">Tómele foto a lo que más vende</p>
          <p className="text-sm text-muted-foreground">La foto entra a su tienda con su precio y le sale un anuncio listo para su Estado. Va con sus Tlacos de regalo.</p>
        </div>
        <Link href={`${base}/productos/foto`} className={`${adminActionButtonPrimary} w-full sm:w-auto sm:justify-self-start`}>
          <Camera className="h-4 w-4" aria-hidden />
          Tomar foto
        </Link>
      </div>

      {storePath ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border p-3">
          <div className="grid min-w-0 gap-0.5">
            <span className="text-xs font-semibold text-muted-foreground">Su tienda</span>
            <span className="truncate text-sm font-bold text-foreground">tlaco.app{storePath}</span>
          </div>
          <Link href={storePath} target="_blank" className={`${adminActionButtonSecondary} shrink-0`}>
            <ExternalLink className="h-4 w-4" aria-hidden />Ver
          </Link>
        </div>
      ) : null}

      <ul className="grid grid-cols-4 gap-2">
        {welcome.kinds.map((kind) => (
          <li key={kind} className="overflow-hidden rounded-xl border border-border-soft bg-border-soft/40">
            {/* eslint-disable-next-line @next/next/no-img-element -- server-drawn PNG behind auth, not an optimizable asset. */}
            <img src={imageUrl(kind)} alt={AD_KIND_LABEL[kind]} width={1080} height={1350} loading="lazy" className="aspect-4/5 h-auto w-full object-cover" />
          </li>
        ))}
      </ul>

      <div className={actionPair}>
        <button type="button" disabled={Boolean(busy)} onClick={() => void share()} className={adminActionButtonSecondary}>
          <Share2 className="h-4 w-4" aria-hidden />
          {busy === "share" ? "Abriendo…" : "Compartir"}
        </button>
        <button type="button" disabled={Boolean(busy)} onClick={() => void download()} className={adminActionButtonSecondary}>
          <Download className="h-4 w-4" aria-hidden />
          {busy === "download" ? "Descargando…" : "Descargar"}
        </button>
      </div>
      {notice ? <Notification tone={notice.tone} message={notice.message} onDismiss={clearNotice} /> : null}

      <div className="grid gap-3">
        {welcome.zone ? (
          <div className="grid content-between gap-3 rounded-2xl border border-border p-4">
            <div className="grid gap-1">
              <p className="text-base font-bold text-foreground">
                <span className="tabular-nums">{welcome.zone.within500}</span> {welcome.zone.plural} a 500 m
              </p>
              <p className="text-sm text-muted-foreground">Su reporte de zona ya está listo, con dos ideas para que lo elijan a usted.</p>
            </div>
            <Link href={`${base}/zona`} className={`${adminActionButtonSecondary} w-full sm:w-auto`}>
              <MapPin className="h-4 w-4" aria-hidden />
              Ver reporte
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
