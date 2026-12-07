"use client";

import { Check, Copy } from "lucide-react";

import { useCopyText } from "@/hooks/useCopyText";
import { PhotoInput } from "@/features/domicilio/components/comun/PhotoInput";
import { adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { neighborCard, neighborLabel } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { PaymentPanelProps } from "@/features/domicilio/interfaces/trackingComponents";

/** V12: the account, the concept and the receipt; nothing is bought until Tlaco sees the money. */
export function TransferPanel({ request, proof, onProof }: PaymentPanelProps) {
  const { copied, copy } = useCopyText();
  const payment = request.payment;
  if (!payment?.account) return null;
  const concept = `Pedido ${request.number}`;
  const rows = [
    { key: "clabe", label: "CLABE", value: payment.account.clabe, copyable: true },
    { key: "holder", label: "A nombre de", value: payment.account.holder, copyable: false },
    ...(payment.account.bank ? [{ key: "bank", label: "Banco", value: payment.account.bank, copyable: false }] : []),
    { key: "concept", label: "Concepto", value: concept, copyable: true },
  ];

  return (
    <section className={`${neighborCard} grid gap-4 p-4`} aria-label="Transferencia">
      <div className="grid gap-1">
        <p className={neighborLabel}>Transfiere</p>
        <p className="text-5xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(payment.due)}</p>
      </div>
      <dl className="grid divide-y divide-border-soft">
        {rows.map((row) => (
          <div key={row.key} className="flex min-h-12 items-center justify-between gap-3 py-1">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              <dd className={`truncate font-semibold text-foreground ${row.key === "clabe" ? "font-mono tabular-nums" : ""}`}>{row.value}</dd>
            </div>
            {row.copyable ? (
              <button type="button" onClick={() => void copy(row.key, row.value)} className={adminActionButtonText}>
                {copied === row.key ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                {copied === row.key ? "Copiado" : "Copiar"}
              </button>
            ) : null}
          </div>
        ))}
      </dl>
      <PhotoInput title="Comprobante" hint="La foto o captura de tu transferencia." file={proof} onChange={onProof} />
      <p className="text-sm text-muted-foreground">Lo revisamos y empezamos a comprar. Si algo falta, te devolvemos la diferencia en efectivo.</p>
    </section>
  );
}
