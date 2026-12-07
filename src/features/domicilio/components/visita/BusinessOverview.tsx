"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, Eye, FileSignature, Package, Pause, Play, Printer, Trash2 } from "lucide-react";

import { actionStack, adminActionButtonDanger, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Notification } from "@/components/ui/Notification";

import { LEVEL_LABEL, STATUS_LABEL, giroLabel } from "@/features/domicilio/constants/deliveryGiros";
import { bannerApi, businessPath } from "@/features/domicilio/constants/routes";
import { visitCard } from "@/features/domicilio/constants/visitClasses";
import { hoursPhrase } from "@/features/domicilio/helpers/hoursPhrase";

import type { BusinessOverviewProps } from "@/features/domicilio/interfaces/visitComponents";

const signedOn = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });

/** A business already in Tlaco: what it has, its banner, and pausing or retiring it. */
export function BusinessOverview({ business, onStatus }: BusinessOverviewProps) {
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = STATUS_LABEL[business.status];

  async function change(next: "publicado" | "pausado" | "baja") {
    setBusy(true);
    setError(null);
    try {
      await onStatus(next);
      setConfirmRetire(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos cambiarlo.");
    } finally {
      setBusy(false);
    }
  }

  const rows = [
    { href: businessPath(business.tenant_id, "como"), icon: Clock, title: LEVEL_LABEL[business.level], detail: hoursPhrase(business.hours) ?? "Horario por día" },
    { href: businessPath(business.tenant_id, "productos"), icon: Package, title: `${business.productCount} productos a la venta`, detail: "Precios y cómo se piden" },
  ];

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-5">
      <PageHeader eyebrow="A domicilio" title={business.name} description={`${giroLabel(business.giro)} en ${business.zoneName}`} action={<StatusBadge tone={status.tone} label={status.label} />} />

      <ul className={`${visitCard} grid divide-y divide-border-soft p-0`}>
        {rows.map((row) => (
          <li key={row.href}>
            <Link href={row.href} className="flex min-h-11 items-center gap-3 p-4 hover:bg-border-soft/40">
              <row.icon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="font-semibold text-foreground">{row.title}</span>
                <span className="truncate text-sm text-muted-foreground">{row.detail}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
        <li className="flex items-center gap-3 p-4">
          <FileSignature className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="font-semibold text-foreground">Permiso</span>
            <span className="text-sm text-muted-foreground">
              {business.permission_signed_at ? `Firmó ${business.permission_signed_by}, el ${signedOn(business.permission_signed_at)}` : "Sin firmar"}
            </span>
          </span>
        </li>
      </ul>

      {error ? <Notification tone="error" message={error} onDismiss={() => setError(null)} /> : null}
      <div className={actionStack}>
        <a href={bannerApi(business.tenant_id)} download className={adminActionButtonSecondary}>
          <Printer className="h-4 w-4" aria-hidden />
          Lona
        </a>
        {business.siteSlug ? (
          <a href={`/sitio/${business.siteSlug}`} target="_blank" rel="noreferrer" className={adminActionButtonSecondary}>
            <Eye className="h-4 w-4" aria-hidden />
            Página
          </a>
        ) : null}
        {business.status === "publicado" ? (
          <button type="button" disabled={busy} onClick={() => void change("pausado")} className={adminActionButtonSecondary}>
            <Pause className="h-4 w-4" aria-hidden />
            Pausar
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void change("publicado")} className={adminActionButtonSecondary}>
            <Play className="h-4 w-4" aria-hidden />
            Abrir
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => setConfirmRetire(true)} className={adminActionButtonDanger}>
          <Trash2 className="h-4 w-4" aria-hidden />
          Baja
        </button>
      </div>

      <ConfirmDialog
        isOpen={confirmRetire}
        onClose={() => setConfirmRetire(false)}
        onConfirm={() => change("baja")}
        title={`¿Dar de baja ${business.name}?`}
        description="Deja de aparecer y de recibir pedidos. Sus productos y su permiso se guardan."
        confirmLabel="Baja"
        variant="danger"
        loading={busy}
      />
    </div>
  );
}
