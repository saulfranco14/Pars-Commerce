"use client";

import Link from "next/link";
import { Camera, Check, Download, ExternalLink, Share2, X } from "lucide-react";

import { useProspectWelcome } from "@/features/growth/hooks/useProspectWelcome";
import { actionPair, adminActionButtonIcon, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { Notification } from "@/components/ui/Notification";

import { AD_KIND_LABEL } from "@/features/growth/constants/prospectAds";

const STEPS = [
  { label: "Tienda", bar: "bg-emerald-700 dark:bg-emerald-400", text: "text-emerald-700 dark:text-emerald-300" },
  { label: "2. Foto", bar: "bg-accent", text: "text-accent-hover dark:text-accent" },
  { label: "3. Estado", bar: "bg-border", text: "text-muted-foreground" },
];

/** Home card of a business that came from its gift ads or a flyer: its store is up, its own photo next, then share. */
export function ProspectWelcomeCard() {
  const { tenant, welcome, imageUrl, close, download, share, busy, notice, clearNotice } = useProspectWelcome();
  if (!tenant || !welcome) return null;
  const base = `/dashboard/${encodeURIComponent(tenant.slug)}`;
  const storePath = tenant.site_slug ? `/sitio/${tenant.site_slug}` : null;

  return (
    <section aria-labelledby="prospect-welcome-title" className="grid gap-4.5 rounded-3xl border border-border bg-surface p-4.5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="prospect-welcome-title" className="min-w-0 truncate text-[22px] font-extrabold leading-tight tracking-tight text-foreground sm:text-2xl">
          {welcome.displayName ? `Listo, ${welcome.displayName}` : "Su tienda está lista"}
        </h2>
        <button type="button" onClick={close} aria-label="Cerrar sus anuncios de regalo" className={`${adminActionButtonIcon} -my-2 -mr-2 border-transparent`}>
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <ol className="grid grid-cols-3 gap-1.5 text-[15px] font-bold" aria-label="Sus pasos">
        {STEPS.map((step, index) => (
          <li key={step.label} aria-current={index === 1 ? "step" : undefined} className={`grid gap-2 whitespace-nowrap ${step.text}`}>
            <span className={`h-1.25 rounded-full ${step.bar}`} aria-hidden />
            <span className="inline-flex items-center gap-1.5">
              {index === 0 ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : null}
              {step.label}
            </span>
          </li>
        ))}
      </ol>

      <div className="grid gap-3.5 rounded-2xl bg-accent/8 p-4.5 sm:flex sm:items-center sm:justify-between">
        <div className="grid gap-1">
          <p className="text-lg font-extrabold leading-tight tracking-tight text-foreground">Foto de lo que más vende</p>
          <p className="text-base leading-normal text-muted-foreground">Entra a su tienda con precio y le sale un anuncio para su Estado.</p>
        </div>
        <Link href={`${base}/productos/foto`} className={`${adminActionButtonPrimary} w-full shrink-0 text-base sm:w-auto`}>
          <Camera className="h-5 w-5" aria-hidden />
          Tomar foto
        </Link>
      </div>

      {storePath ? (
        <Link href={storePath} target="_blank" aria-label="Ver su tienda" className="flex min-h-12 items-center justify-between gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
          <span className="grid min-w-0">
            <span className="text-sm text-muted-foreground">Su tienda</span>
            <span className="truncate text-base font-bold text-foreground">tlaco.app{storePath}</span>
          </span>
          <ExternalLink className="h-5.5 w-5.5 shrink-0 text-accent" aria-hidden />
        </Link>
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
        <button type="button" disabled={Boolean(busy)} onClick={() => void download()} className={adminActionButtonSecondary}>
          <Download className="h-4 w-4" aria-hidden />
          {busy === "download" ? "Bajando…" : "Descargar"}
        </button>
        <button type="button" disabled={Boolean(busy)} onClick={() => void share()} className={adminActionButtonSecondary}>
          <Share2 className="h-4 w-4" aria-hidden />
          {busy === "share" ? "Abriendo…" : "Compartir"}
        </button>
      </div>
      {notice ? <Notification tone={notice.tone} message={notice.message} onDismiss={clearNotice} /> : null}

      {welcome.zone ? (
        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <div className="grid min-w-0">
            <p className="truncate text-base font-bold text-foreground">
              <span className="tabular-nums">{welcome.zone.within500}</span> {welcome.zone.plural} a 500 m
            </p>
            <p className="truncate text-sm text-muted-foreground">Su reporte de zona</p>
          </div>
          <Link href={`${base}/zona`} aria-label="Ver su reporte de zona" className={`${adminActionButtonSecondary} shrink-0`}>Ver</Link>
        </div>
      ) : null}
    </section>
  );
}
