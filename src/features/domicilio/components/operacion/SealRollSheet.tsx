"use client";

import { useState } from "react";

import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import type { CouriersAdminProps } from "@/features/domicilio/interfaces/operationComponents";

/** C06: a roll of numbered seals handed to one courier. Each folio serves once and only for them. */
export function SealRollSheet({ admin }: CouriersAdminProps) {
  const courier = admin.sealsFor;
  const [prefix, setPrefix] = useState("A");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  if (!courier) return null;
  const from = Number(first);
  const to = Number(last);
  const count = Number.isInteger(from) && Number.isInteger(to) && to >= from && from > 0 ? to - from + 1 : 0;

  return (
    <FormSheet
      isOpen
      onClose={admin.closeSeals}
      title="Rollo de sellos"
      description={`${courier.name} tiene ${courier.sealsLeft}`}
      footer={
        <div className={actionPair}>
          <button type="button" onClick={admin.closeSeals} className={adminActionButtonSecondary}>
            Cancelar
          </button>
          <button type="button" disabled={!count || admin.busy === "sellos"} onClick={() => void admin.giveSeals(prefix, from, to)} className={adminActionButtonPrimary}>
            {admin.busy === "sellos" ? "Guardando…" : "Entregar"}
          </button>
        </div>
      }
    >
      <div className="grid gap-4">
        <div className="grid grid-cols-[5rem_1fr_1fr] gap-3">
          <FormInput label="Letra" value={prefix} maxLength={2} autoCapitalize="characters" onChange={(event) => setPrefix(event.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} />
          <FormInput label="Del" inputMode="numeric" placeholder="401" value={first} onChange={(event) => setFirst(event.target.value.replace(/\D/g, ""))} />
          <FormInput label="Al" inputMode="numeric" placeholder="450" value={last} onChange={(event) => setLast(event.target.value.replace(/\D/g, ""))} />
        </div>
        <p className="text-sm text-muted-foreground">{count ? `${count} sellos: ${prefix}-${from} a ${prefix}-${to}.` : "Escribe el primero y el último folio del rollo."}</p>
        {admin.actionError ? <Notification tone="error" message={admin.actionError} /> : null}
      </div>
    </FormSheet>
  );
}
