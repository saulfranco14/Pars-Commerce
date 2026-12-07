"use client";

import { ToggleRow } from "@/features/domicilio/components/comun/ToggleRow";
import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborLabel } from "@/features/domicilio/constants/neighborClasses";

import type { ZoneSettingsProps } from "@/features/domicilio/interfaces/operationComponents";
import type { ZoneSettings, ZoneSettingsInput } from "@/features/domicilio/interfaces/payments";
import type { PriceByStops } from "@/features/domicilio/interfaces/zone";

const money = (text: string) => Number(text.replace(/[^\d.]/g, "")) || 0;

function openHint(zone: ZoneSettings, values: ZoneSettingsInput): string {
  if (values.open) return "Apagado, la zona queda en pausa.";
  if (values.minBusinesses !== zone.minBusinesses) return "Contamos los negocios al guardar.";
  return zone.missing > 0 ? `Faltan ${zone.missing} negocios para abrir.` : "Lista para abrir.";
}

/** T09: one zone's switches and numbers; transfer needs the account it pays into. */
export function ZoneSettingsSheet({ admin }: ZoneSettingsProps) {
  const draft = admin.draft;
  if (!draft) return null;
  const { values, zone } = draft;
  const setFee = (index: number, text: string) => admin.edit({ fees: values.fees.map((fee, at) => (at === index ? money(text) : fee)) as PriceByStops });

  return (
    <FormSheet
      isOpen
      onClose={admin.close}
      title={zone.name}
      description={zone.municipio}
      footer={
        <div className={actionPair}>
          <button type="button" onClick={admin.close} className={adminActionButtonSecondary}>
            Cancelar
          </button>
          <button type="button" disabled={admin.busy === "guardar"} onClick={() => void admin.save()} className={adminActionButtonPrimary}>
            {admin.busy === "guardar" ? "Guardando…" : "Guardar"}
          </button>
        </div>
      }
    >
      <div className="grid gap-5">
        <FormInput
          label="Negocios para abrir"
          optional
          inputMode="numeric"
          maxLength={3}
          placeholder="25"
          hint="Vacío pide la mezcla completa de 25 por giro."
          value={values.minBusinesses === null ? "" : String(values.minBusinesses)}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            admin.edit({ minBusinesses: digits ? Number(digits) : null });
          }}
        />
        <section className="grid gap-1 divide-y divide-border-soft">
          <ToggleRow title="Recibir pedidos" description={openHint(zone, values)} checked={values.open} onChange={(open) => admin.edit({ open })} />
          <ToggleRow title="Efectivo" checked={values.cash} onChange={(cash) => admin.edit({ cash })} />
          <ToggleRow title="Transferencia" description="Espera al contador." checked={values.transfer} onChange={(transfer) => admin.edit({ transfer })} />
          <ToggleRow title="Tarjeta" description="¿Quién paga la comisión? Hoy la pone Tlaco." checked={values.card} onChange={(card) => admin.edit({ card })} />
          <ToggleRow title="Saldo a favor" description="Aparece cuando el envío tenga costo." checked={values.credit} onChange={(credit) => admin.edit({ credit })} />
          <ToggleRow title="Repartidores de la lista" description="Espera al abogado laboral." checked={values.externalCouriers} onChange={(externalCouriers) => admin.edit({ externalCouriers })} />
          <ToggleRow title="Sellos en cada bolsa" checked={values.seals} onChange={(seals) => admin.edit({ seals })} />
        </section>

        {values.transfer ? (
          <section className="grid gap-3">
            <p className={neighborLabel}>Cuenta para transferencias</p>
            <FormInput label="CLABE" inputMode="numeric" maxLength={18} value={values.clabe} onChange={(event) => admin.edit({ clabe: event.target.value.replace(/\D/g, "") })} />
            <FormInput label="A nombre de" maxLength={80} value={values.holder} onChange={(event) => admin.edit({ holder: event.target.value })} />
            <FormInput label="Banco (opcional)" maxLength={40} value={values.bank} onChange={(event) => admin.edit({ bank: event.target.value })} />
          </section>
        ) : null}

        <section className="grid gap-3">
          <p className={neighborLabel}>Envío por número de negocios</p>
          <div className="grid grid-cols-3 gap-2">
            {values.fees.map((fee, index) => (
              <FormInput key={index} label={`${index + 1} ${index === 0 ? "negocio" : "negocios"}`} inputMode="decimal" value={String(fee)} onChange={(event) => setFee(index, event.target.value)} />
            ))}
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <FormInput label="Compra mínima" inputMode="decimal" value={String(values.minPurchase)} onChange={(event) => admin.edit({ minPurchase: money(event.target.value) })} />
          <FormInput label="Fondo máximo" inputMode="decimal" value={String(values.maxFloat)} onChange={(event) => admin.edit({ maxFloat: money(event.target.value) })} />
          <FormInput label="Tope del primer pedido" inputMode="decimal" value={String(values.firstOrderCap)} onChange={(event) => admin.edit({ firstOrderCap: money(event.target.value) })} />
          <FormInput label="Tope después" inputMode="decimal" value={String(values.orderCap)} onChange={(event) => admin.edit({ orderCap: money(event.target.value) })} />
        </section>
        {admin.actionError ? <Notification tone="error" message={admin.actionError} /> : null}
      </div>
    </FormSheet>
  );
}
