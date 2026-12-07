"use client";

import { useState } from "react";
import useSWR from "swr";

import { useBoardAction } from "@/features/domicilio/hooks/useBoardAction";

import { LIVE_REFRESH_MS } from "@/features/domicilio/constants/delivery";
import { PAYMENTS_API } from "@/features/domicilio/constants/routes";
import { actOnPayment, fetchPayments, giveCredit } from "@/features/domicilio/services/paymentsApi";

import type { CreditInput, PaymentNextStep, PaymentRefund, PaymentReview } from "@/features/domicilio/interfaces/payments";

export interface RejectDraft {
  payment: PaymentReview;
  issue: string | null;
  received: string;
  next: PaymentNextStep | null;
}

const toNumber = (text: string) => Number(text.replace(/[^\d.]/g, ""));

/** T07 and G82: transfers to check against the account, money to return, and credit to give. */
export function usePaymentsAdmin() {
  const { data, error, isLoading, mutate } = useSWR(PAYMENTS_API, fetchPayments, { refreshInterval: LIVE_REFRESH_MS });
  const action = useBoardAction(mutate);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const [reject, setReject] = useState<RejectDraft | null>(null);
  const [credit, setCredit] = useState<CreditInput | null>(null);
  const reviewing = data?.reviewing ?? [];
  const selected = reviewing.find((row) => row.id === selectedId) ?? reviewing[0] ?? null;

  const received = reject ? toNumber(reject.received) : 0;
  const rejectValid = Boolean(reject?.issue && reject.next && reject.received.trim() !== "" && Number.isFinite(received) && received >= 0 && received < (reject?.payment.amount ?? 0) && !(reject?.next === "efectivo" && received === 0));

  return {
    board: data ?? null,
    isLoading,
    error: error instanceof Error ? error.message : null,
    ...action,
    selected,
    select: (payment: PaymentReview) => setSelectedId(payment.id),
    seen: (payment: PaymentReview) => Boolean(seen[payment.id]),
    setSeen: (payment: PaymentReview, value: boolean) => setSeen((current) => ({ ...current, [payment.id]: value })),
    approve: (payment: PaymentReview) => action.run(`aprobar:${payment.id}`, () => actOnPayment(payment.id, { action: "revisar", received: payment.amount, reason: null, next: null })),
    reject,
    rejectValid,
    rejectReceived: received,
    openReject: (payment: PaymentReview) => {
      action.clearError();
      setReject({ payment, issue: null, received: "", next: null });
    },
    editReject: (patch: Partial<Omit<RejectDraft, "payment">>) => setReject((current) => (current ? { ...current, ...patch } : current)),
    closeReject: () => setReject(null),
    sendReject: async () => {
      if (!reject || !rejectValid) return;
      const done = await action.run("rechazar", () => actOnPayment(reject.payment.id, { action: "revisar", received, reason: reject.issue, next: reject.next }));
      if (done !== null) setReject(null);
    },
    markReturned: (refund: PaymentRefund) => action.run(`devuelto:${refund.id}`, () => actOnPayment(refund.id, { action: "devuelto" })),
    credit,
    openCredit: () => {
      action.clearError();
      setCredit({ phone: "", amount: 0, reason: "" });
    },
    editCredit: (patch: Partial<CreditInput>) => setCredit((current) => (current ? { ...current, ...patch } : current)),
    closeCredit: () => setCredit(null),
    sendCredit: async () => {
      if (!credit) return;
      const done = await action.run("saldo", () => giveCredit(credit));
      if (done) setCredit(null);
    },
  };
}
