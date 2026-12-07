"use client";

import { AtSign, Car, Phone, User } from "lucide-react";

import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborChip, neighborLabel } from "@/features/domicilio/constants/neighborClasses";

import type { CouriersAdminProps } from "@/features/domicilio/interfaces/operationComponents";
import type { CourierVehicle } from "@/features/domicilio/interfaces/request";

const VEHICLES: Array<{ key: CourierVehicle; label: string }> = [
  { key: "pie", label: "A pie" },
  { key: "bici", label: "Bici" },
  { key: "moto", label: "Moto" },
  { key: "auto", label: "Auto" },
];

/** A new courier: their account to sign in at /reparto, shown once when created. */
export function NewCourierSheet({ admin }: CouriersAdminProps) {
  const draft = admin.draft;
  if (!draft) return null;

  if (draft.created) {
    return (
      <FormSheet isOpen onClose={admin.closeDraft} title="Listo" description={`${draft.name} ya puede entrar a tlaco.app/reparto`} footer={<button type="button" onClick={admin.closeDraft} className={`${adminActionButtonPrimary} w-full`}>Listo</button>}>
        <dl className="grid gap-3 text-sm">
          <div className="grid gap-1">
            <dt className={neighborLabel}>Usuario</dt>
            <dd className="select-all font-mono text-lg font-bold">{draft.created.login}</dd>
          </div>
          {draft.created.password ? (
            <div className="grid gap-1">
              <dt className={neighborLabel}>Contraseña</dt>
              <dd className="select-all font-mono text-lg font-bold">{draft.created.password}</dd>
            </div>
          ) : (
            <p className="text-muted-foreground">Ya tenía cuenta: entra con su contraseña de siempre.</p>
          )}
          {draft.relation === "externo" ? <Notification tone="warning" message="Queda suspendido hasta firmar su contrato. Actívalo entonces." /> : null}
          {draft.created.password ? <p className="text-muted-foreground">Anótala ahora: no se vuelve a mostrar.</p> : null}
        </dl>
      </FormSheet>
    );
  }

  return (
    <FormSheet
      isOpen
      onClose={admin.closeDraft}
      title="Nuevo repartidor"
      footer={
        <div className={actionPair}>
          <button type="button" onClick={admin.closeDraft} className={adminActionButtonSecondary}>
            Cancelar
          </button>
          <button type="button" disabled={admin.busy === "crear"} onClick={() => void admin.create()} className={adminActionButtonPrimary}>
            {admin.busy === "crear" ? "Creando…" : "Crear"}
          </button>
        </div>
      }
    >
      <div className="grid gap-4">
        <FormInput label="Nombre" icon={User} value={draft.name} maxLength={60} onChange={(event) => admin.editDraft({ name: event.target.value })} />
        <FormInput label="Teléfono" icon={Phone} type="tel" inputMode="tel" value={draft.phone} onChange={(event) => admin.editDraft({ phone: event.target.value })} />
        <FormInput label="Correo o usuario" icon={AtSign} optional hint="Si lo dejas vacío, le hacemos un usuario con su nombre." value={draft.email} onChange={(event) => admin.editDraft({ email: event.target.value })} />
        <fieldset className="grid gap-2">
          <legend className={`${neighborLabel} mb-2`}>¿Cómo se mueve?</legend>
          <div className="grid grid-cols-4 gap-2">
            {VEHICLES.map((vehicle) => (
              <button key={vehicle.key} type="button" aria-pressed={draft.vehicle === vehicle.key} onClick={() => admin.editDraft({ vehicle: vehicle.key })} className={neighborChip(draft.vehicle === vehicle.key)}>
                {vehicle.label}
              </button>
            ))}
          </div>
        </fieldset>
        {draft.vehicle === "moto" || draft.vehicle === "auto" ? <FormInput label="Placas" icon={Car} optional value={draft.plates ?? ""} onChange={(event) => admin.editDraft({ plates: event.target.value })} /> : null}
        <fieldset className="grid gap-2">
          <legend className={`${neighborLabel} mb-2`}>¿Quién es?</legend>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={draft.relation === "familia"} onClick={() => admin.editDraft({ relation: "familia" })} className={neighborChip(draft.relation === "familia")}>
              Familia
            </button>
            <button type="button" aria-pressed={draft.relation === "externo"} onClick={() => admin.editDraft({ relation: "externo" })} className={neighborChip(draft.relation === "externo")}>
              Externo
            </button>
          </div>
          {draft.relation === "externo" ? <p className="text-xs text-muted-foreground">Queda suspendido hasta que firme su contrato.</p> : null}
        </fieldset>
        {admin.actionError ? <Notification tone="error" message={admin.actionError} /> : null}
      </div>
    </FormSheet>
  );
}
