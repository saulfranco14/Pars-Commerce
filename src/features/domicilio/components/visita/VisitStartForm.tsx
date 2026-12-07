"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Crosshair, MapPin, Phone, Store, User } from "lucide-react";

import { useVisitStart } from "@/features/domicilio/hooks/useVisitStart";
import { adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";
import { VisitHeader } from "@/features/domicilio/components/visita/VisitHeader";

import { BUSINESSES_PATH } from "@/features/domicilio/constants/routes";
import { DELIVERY_GIROS } from "@/features/domicilio/constants/deliveryGiros";
import { visitChip, visitFooter, visitLabel, visitNext } from "@/features/domicilio/constants/visitClasses";

import type { ZoneLineProps } from "@/features/domicilio/interfaces/visitComponents";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-border-soft/60" /> });

/** A01: who it is and where it stands. Done standing in the shop, so «Estoy aquí» places the pin. */
export function VisitStartForm() {
  const params = useSearchParams();
  const asked = Number(params.get("vecinos") ?? 0);
  const visit = useVisitStart();
  const { register, watch, setValue, formState } = visit.form;
  const { errors, isSubmitting } = formState;
  const giro = watch("giro");

  return (
    <form noValidate onSubmit={visit.submit} className="mx-auto grid w-full max-w-lg gap-5">
      <VisitHeader step={1} title="Nuevo negocio" backHref={BUSINESSES_PATH} />
      {asked > 0 ? <Notification tone="success" message={`${asked} ${asked === 1 ? "vecino pidió" : "vecinos pidieron"} este negocio.`} /> : null}

      <FormInput label="Nombre del negocio" icon={Store} placeholder="Tacos Lupita" autoComplete="off" error={errors.name?.message} {...register("name")} />

      <fieldset>
        <legend className={visitLabel}>¿Qué vende?</legend>
        <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DELIVERY_GIROS.map((item) => (
            <button key={item.key} type="button" role="radio" aria-checked={giro === item.key} onClick={() => setValue("giro", item.key, { shouldValidate: formState.isSubmitted })} className={visitChip(giro === item.key)}>
              {item.label}
            </button>
          ))}
        </div>
        {errors.giro ? <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{errors.giro.message}</p> : null}
      </fieldset>

      <FormInput label="¿Quién atiende?" icon={User} placeholder="Doña Lupita" autoComplete="off" error={errors.contactName?.message} {...register("contactName")} />
      <FormInput label="Su teléfono" icon={Phone} optional inputMode="tel" placeholder="55 1234 5678" hint="Si no usa celular, déjalo vacío." error={errors.contactPhone?.message} {...register("contactPhone")} />

      <div className="grid gap-2">
        <span className={visitLabel}>Dónde está</span>
        <div className="relative overflow-hidden rounded-2xl border border-border">
          <PlaceMap pins={visit.point ? [{ id: "negocio", ...visit.point, active: true }] : []} onMove={visit.movePoint} ariaLabel="Ubicación del negocio" className="h-56" />
        </div>
        <button type="button" disabled={visit.locating} onClick={() => void visit.locate()} className={`${adminActionButtonSecondary} w-full`}>
          <Crosshair className="h-4 w-4" aria-hidden />
          {visit.locating ? "Buscando…" : "Estoy aquí"}
        </button>
        <ZoneLine point={Boolean(visit.point)} loading={visit.zoneLoading} zone={visit.zone} denied={visit.locateDenied} />
      </div>

      <FormInput label="Calle y número" icon={MapPin} autoComplete="off" placeholder="Amanecer Ranchero 12" error={errors.addressText?.message} {...register("addressText")} />
      <FormInput label="Referencia" optional autoComplete="off" placeholder="Toldo rojo, junto a la farmacia" error={errors.reference?.message} {...register("reference")} />

      {visit.error ? <Notification tone="error" message={visit.error} onDismiss={visit.clearError} /> : null}
      <div className={visitFooter}>
        <button type="submit" disabled={isSubmitting} className={visitNext}>
          {isSubmitting ? "Guardando…" : "Siguiente"}
        </button>
      </div>
    </form>
  );
}

function ZoneLine({ point, loading, zone, denied }: ZoneLineProps) {
  if (!point) return <p className="text-sm text-muted-foreground">{denied ? "El teléfono no dio la ubicación. Toca el mapa donde está el negocio." : "Toca «Estoy aquí» o el mapa donde está el negocio."}</p>;
  if (loading) return <p className="text-sm text-muted-foreground">Buscando la zona…</p>;
  if (!zone) return <Notification tone="warning" message="Este punto está fuera de las zonas de reparto." />;
  return <p className="text-sm font-medium text-foreground">{zone.name}, {zone.municipio}. Dentro de la zona.</p>;
}
