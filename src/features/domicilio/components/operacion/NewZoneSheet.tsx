"use client";

import dynamic from "next/dynamic";
import { Crosshair, MapPin, Search } from "lucide-react";

import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborLabel } from "@/features/domicilio/constants/neighborClasses";

import type { NewZoneProps } from "@/features/domicilio/interfaces/operationComponents";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-border-soft/60" /> });

/** A zone is its centre and the six hexagons around it, about 5 km². */
export function NewZoneSheet({ zone }: NewZoneProps) {
  const { register, formState } = zone.form;
  const { errors, isSubmitting } = formState;

  return (
    <FormSheet
      isOpen={zone.isOpen}
      onClose={zone.close}
      title="Nueva zona"
      description="Abarca unos 5 km² alrededor del centro. Abre a pedidos desde Editar, cuando tenga sus negocios."
      footer={
        <div className={actionPair}>
          <button type="button" onClick={zone.close} className={adminActionButtonSecondary}>
            Cancelar
          </button>
          <button type="submit" form="new-zone" disabled={isSubmitting} className={adminActionButtonPrimary}>
            {isSubmitting ? "Creando…" : "Crear"}
          </button>
        </div>
      }
    >
      <form id="new-zone" noValidate onSubmit={zone.submit} className="grid gap-5">
        <FormInput label="Colonia" icon={MapPin} placeholder="Xochitenco" autoComplete="off" error={errors.name?.message} {...register("name")} />
        <FormInput label="Municipio" placeholder="Chimalhuacán" autoComplete="off" error={errors.municipio?.message} {...register("municipio")} />

        <div className="grid gap-2">
          <span className={neighborLabel}>Centro de la zona</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              aria-label="Buscar el centro"
              value={zone.search.query}
              onChange={(event) => zone.search.setQuery(event.target.value)}
              placeholder="Busca la colonia o una calle"
              className="min-h-11 w-full rounded-xl border border-border bg-background py-0 pl-9 pr-3 text-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
            />
            {zone.search.places.length > 0 ? (
              <div className="absolute z-1000 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-lg">
                {zone.search.places.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => void zone.pickPlace(place)}
                    className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-foreground hover:bg-muted"
                  >
                    {place.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-border">
            <PlaceMap pins={zone.point ? [{ id: "centro", ...zone.point, active: true }] : []} onMove={zone.movePoint} ariaLabel="Centro de la zona" className="h-56" />
          </div>
          <button type="button" disabled={zone.locating} onClick={() => void zone.locate()} className={`${adminActionButtonSecondary} w-full`}>
            <Crosshair className="h-4 w-4" aria-hidden />
            {zone.locating ? "Buscando…" : "Estoy aquí"}
          </button>
          <p className="text-sm text-muted-foreground">{zone.point ? "Mueve el punto tocando el mapa." : "Busca el lugar, toca «Estoy aquí» o toca el mapa."}</p>
        </div>

        {zone.error ? <Notification tone="error" message={zone.error} onDismiss={zone.clearError} /> : null}
      </form>
    </FormSheet>
  );
}
