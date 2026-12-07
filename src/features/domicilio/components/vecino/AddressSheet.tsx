"use client";

import dynamic from "next/dynamic";
import { Hash, LocateFixed, MapPin, Phone, Signpost, User } from "lucide-react";

import { useAddressSheet } from "@/features/domicilio/hooks/useAddressSheet";
import { ToggleRow } from "@/features/domicilio/components/comun/ToggleRow";
import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary, adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { neighborChip, neighborLabel } from "@/features/domicilio/constants/neighborClasses";

import type { AddressSheetProps } from "@/features/domicilio/interfaces/checkoutComponents";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-border-soft/60" /> });
const KINDS = [
  { key: "casa", label: "Casa" },
  { key: "trabajo", label: "Trabajo" },
  { key: "familiar", label: "Familiar" },
] as const;
const FORM_ID = "nueva-direccion";

/** G01: a new address, with its pin on the map. */
export function AddressSheet({ isOpen, onClose, center, recipient, onSaved }: AddressSheetProps) {
  const sheet = useAddressSheet({ center, recipient, onSaved });
  const { register, formState } = sheet.form;
  const errors = formState.errors;

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva dirección"
      footer={
        <div className={actionPair}>
          <button type="button" onClick={onClose} className={adminActionButtonSecondary}>
            Cancelar
          </button>
          <button type="submit" form={FORM_ID} disabled={sheet.saving} className={adminActionButtonPrimary}>
            {sheet.saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={sheet.submit} noValidate className="grid gap-4">
        <fieldset className="grid gap-2">
          <legend className={`${neighborLabel} mb-2`}>¿Qué lugar es?</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {KINDS.map((kind) => (
              <button key={kind.key} type="button" role="radio" aria-checked={sheet.kind === kind.key} onClick={() => sheet.pickKind(kind.key)} className={neighborChip(sheet.kind === kind.key)}>
                {kind.label}
              </button>
            ))}
          </div>
        </fieldset>
        <FormInput label="Nombre del lugar" maxLength={60} error={errors.label?.message} {...register("label")} />

        <div className="grid gap-2">
          {sheet.shownPoint ? (
            <PlaceMap pins={[{ id: "puerta", ...sheet.shownPoint, active: sheet.pinned }]} onMove={sheet.setPoint} ariaLabel="Dónde está tu puerta" className="h-44 rounded-2xl" />
          ) : null}
          <div className="flex items-center gap-2">
            <p className="flex-1 text-xs text-muted-foreground">{sheet.pinned ? "Mueve el punto si no quedó en tu puerta." : "Toca el mapa donde está tu puerta."}</p>
            <button type="button" onClick={() => void sheet.locate()} disabled={sheet.locating} className={adminActionButtonText}>
              <LocateFixed className="h-4 w-4" aria-hidden />
              {sheet.locating ? "Buscando…" : "Aquí"}
            </button>
          </div>
          {sheet.denied ? <p className="text-xs text-muted-foreground">Sin permiso de ubicación: toca el mapa.</p> : null}
        </div>

        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <FormInput label="Calle" icon={MapPin} maxLength={100} autoComplete="address-line1" error={errors.street?.message} {...register("street")} />
          <FormInput label="Número" icon={Hash} maxLength={20} error={errors.number?.message} {...register("number")} />
        </div>
        <FormInput label="Colonia" maxLength={60} error={errors.colonia?.message} {...register("colonia")} />
        <FormInput label="Referencia" icon={Signpost} placeholder="Zaguán negro, frente a la tienda" maxLength={200} error={errors.reference?.message} {...register("reference")} />
        <FormInput label="Quién recibe" icon={User} maxLength={80} autoComplete="name" error={errors.recipientName?.message} {...register("recipientName")} />
        <FormInput label="Teléfono" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" error={errors.recipientPhone?.message} {...register("recipientPhone")} />
        <ToggleRow title="Usar siempre esta dirección" checked={sheet.isDefault} onChange={sheet.setDefault} />

        {sheet.error ? <Notification tone="error" message={sheet.error} /> : null}
      </form>
    </FormSheet>
  );
}
