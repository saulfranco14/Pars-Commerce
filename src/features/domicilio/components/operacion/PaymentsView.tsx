"use client";

import { Gift, Landmark, ReceiptText, Undo2 } from "lucide-react";

import { usePaymentsAdmin } from "@/features/domicilio/hooks/usePaymentsAdmin";
import { RepartoTabs } from "@/features/domicilio/components/RepartoTabs";
import { CreditSheet } from "@/features/domicilio/components/operacion/CreditSheet";
import { RejectTransferSheet } from "@/features/domicilio/components/operacion/RejectTransferSheet";
import { AdminListCard } from "@/components/admin/AdminListCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary, pageHeaderCta, pageSecondaryAction } from "@/components/admin/actionButtonClasses";

import { clockLabel } from "@/features/domicilio/helpers/deliveryTime";
import { formatPesos } from "@/features/qr/helpers/format";
import { formatMexicanPhoneInput } from "@/lib/phone";

/** T07: each transfer checked against the account before anything is bought; below, money to return. */
export function PaymentsView() {
  const admin = usePaymentsAdmin();
  const board = admin.board;
  const selected = admin.selected;
  const count = board?.reviewing.length ?? 0;

  return (
    <div className="grid gap-6">
      <RepartoTabs />
      <PageHeader
        eyebrow="A domicilio"
        title="Pagos"
        description={count ? `${count} ${count === 1 ? "transferencia espera" : "transferencias esperan"} tu revisión.` : "Nada por revisar."}
        action={
          board?.creditEnabled ? (
            <button type="button" onClick={admin.openCredit} className={pageHeaderCta}>
              <Gift className="h-4 w-4" aria-hidden />
              Dar saldo
            </button>
          ) : null
        }
      />
      {admin.error ? <Notification tone="error" message={admin.error} /> : null}
      {admin.actionError && !admin.reject && !admin.credit ? <Notification tone="error" message={admin.actionError} /> : null}
      {admin.isLoading ? <LoadingBlock variant="skeleton" /> : null}

      {board && count === 0 ? <EmptyState icon={Landmark} title="Sin transferencias por revisar" description="Cuando un vecino suba su comprobante, aparece aquí." /> : null}

      {board && selected ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <ul className="grid content-start gap-2" aria-label="Transferencias">
            {board.reviewing.map((payment) => {
              const on = payment.id === selected.id;
              return (
                <li key={payment.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => admin.select(payment)}
                    className={`flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-2 text-left transition-colors ${on ? "border-accent bg-accent/5" : "border-border bg-surface hover:border-accent/40"}`}
                  >
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate text-sm font-semibold text-foreground">{payment.contactName}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        Pedido {payment.number} · {payment.zoneName} · {clockLabel(payment.createdAt)}
                      </span>
                    </span>
                    <span className="text-base font-bold tabular-nums">{formatPesos(payment.amount)}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <section className="grid content-start gap-4 rounded-2xl border border-border bg-surface p-4" aria-label="Comprobante">
            {selected.proofUrl ? (
              <a href={selected.proofUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-border-soft bg-border-soft/40">
                {/* eslint-disable-next-line @next/next/no-img-element -- a private signed URL that expires in minutes */}
                <img src={selected.proofUrl} alt={`Comprobante del pedido ${selected.number}`} className="max-h-96 w-full object-contain" />
              </a>
            ) : (
              <div className="flex min-h-40 items-center justify-center rounded-xl bg-border-soft/40 text-sm text-muted-foreground">
                <ReceiptText className="mr-2 h-5 w-5" aria-hidden />
                Sin foto
              </div>
            )}
            <div className="grid gap-2">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-foreground">Debe decir</span>
                <span className="text-4xl font-bold tracking-tight tabular-nums">{formatPesos(selected.amount)}</span>
              </p>
              <dl className="grid gap-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Suma de sus productos</dt>
                  <dd className="tabular-nums">{formatPesos(selected.goodsTotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Envío</dt>
                  <dd className="tabular-nums">{formatPesos(selected.fee)}</dd>
                </div>
                {selected.paidBefore > 0 ? (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Ya recibimos</dt>
                    <dd className="tabular-nums">−{formatPesos(selected.paidBefore)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Concepto</dt>
                  <dd className="font-semibold">Pedido {selected.number}</dd>
                </div>
              </dl>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-border-soft/50 px-3">
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-accent" checked={admin.seen(selected)} onChange={(event) => admin.setSeen(selected, event.target.checked)} />
              <span className="text-sm font-semibold text-foreground">Ya lo vi en la cuenta, no sólo en la foto</span>
            </label>
            <div className={actionPair}>
              <button type="button" disabled={admin.busy !== null} onClick={() => admin.openReject(selected)} className={adminActionButtonSecondary}>
                Rechazar
              </button>
              <button type="button" disabled={!admin.seen(selected) || admin.busy !== null} onClick={() => void admin.approve(selected)} className={adminActionButtonPrimary}>
                {admin.busy === `aprobar:${selected.id}` ? "Aprobando…" : "Aprobar"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {board?.toReturn.length ? (
        <section className="grid gap-3">
          <h2 className="text-lg font-bold text-foreground">Por devolver</h2>
          <p className="text-sm text-muted-foreground">Pedidos cancelados que ya habían pagado. Devuelve por el mismo medio y márcalo.</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {board.toReturn.map((refund) => (
              <AdminListCard
                key={refund.id}
                icon={Undo2}
                title={`${refund.contactName} · ${formatPesos(refund.amount)}`}
                badge={<StatusBadge tone="warning" label={refund.method === "tarjeta" ? "Tarjeta" : "Transferencia"} compact />}
                meta={`Pedido ${refund.number} · ${formatMexicanPhoneInput(refund.contactPhone)}`}
                actions={
                  <button type="button" disabled={admin.busy !== null} onClick={() => void admin.markReturned(refund)} className={pageSecondaryAction}>
                    Devuelto
                  </button>
                }
              />
            ))}
          </div>
        </section>
      ) : null}

      <RejectTransferSheet admin={admin} />
      <CreditSheet admin={admin} />
    </div>
  );
}
