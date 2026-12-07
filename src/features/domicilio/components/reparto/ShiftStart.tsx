"use client";

import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";

import { PhotoInput } from "@/features/domicilio/components/comun/PhotoInput";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";

import { MIN_SEALS } from "@/features/domicilio/constants/delivery";
import { bigPrimary, neighborCard, neighborChip, neighborLabel, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { ShiftStartProps } from "@/features/domicilio/interfaces/courierComponents";

const CHECKS = ["Bolsa térmica limpia", "Bolsa aparte para pollo crudo", "Batería y datos"];

/** R21 + R04: the photo of the day, the cash float counted, and the bags ready. */
export function ShiftStart({ courier }: ShiftStartProps) {
  const home = courier.home!;
  const [zoneId, setZoneId] = useState(home.zones[0]?.id ?? "");
  const [selfie, setSelfie] = useState<File | null>(null);
  const [complete, setComplete] = useState(true);
  const [other, setOther] = useState("");
  const [checks, setChecks] = useState<string[]>([]);
  const float = complete ? home.courier.maxFloat : Number(other.replace(/[^\d.]/g, ""));
  const fewSeals = home.courier.sealsRequired && home.courier.sealsLeft < MIN_SEALS;
  const ready = Boolean(selfie && zoneId && checks.length === CHECKS.length && Number.isFinite(float) && float >= 0 && home.window && !fewSeals);

  return (
    <>
      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <div className="grid gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Hola, {home.courier.name.split(" ")[0]}</h1>
          <p className="text-sm text-muted-foreground">{home.window ? `Turno del día, ${home.window.label}` : home.nextWindow ? `Ahorita no hay turno. El siguiente: ${home.nextWindow}.` : "Hoy ya no hay turno con tu vehículo."}</p>
        </div>

        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}

        {home.zones.length > 1 ? (
          <fieldset className="grid gap-2">
            <legend className={`${neighborLabel} mb-2`}>Tu zona</legend>
            <div className="grid grid-cols-2 gap-2">
              {home.zones.map((zone) => (
                <button key={zone.id} type="button" aria-pressed={zoneId === zone.id} onClick={() => setZoneId(zone.id)} className={neighborChip(zoneId === zone.id)}>
                  {zone.name}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        <PhotoInput title="Foto para empezar" hint="Así sabemos que eres tú y no alguien con tu cuenta." capture="user" file={selfie} onChange={setSelfie} />

        <section className={`${neighborCard} grid gap-3 p-4`}>
          <p className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Fondo que recibes</span>
            <span className="text-3xl font-bold tracking-tight tabular-nums">{formatPesos(home.courier.maxFloat)}</span>
          </p>
          <p className="text-xs text-muted-foreground">Cuéntalo antes de aceptar.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={complete} onClick={() => setComplete(true)} className={neighborChip(complete)}>
              Completo
            </button>
            <button type="button" aria-pressed={!complete} onClick={() => setComplete(false)} className={neighborChip(!complete)}>
              Otra cantidad
            </button>
          </div>
          {!complete ? <FormInput label="¿Cuánto recibiste?" inputMode="decimal" placeholder="$800" value={other} onChange={(event) => setOther(event.target.value)} /> : null}
        </section>

        <fieldset className="grid gap-2">
          <legend className={`${neighborLabel} mb-2`}>Antes de salir</legend>
          {CHECKS.map((check) => (
            <label key={check} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" className="h-5 w-5 accent-accent" checked={checks.includes(check)} onChange={() => setChecks(checks.includes(check) ? checks.filter((item) => item !== check) : [...checks, check])} />
              <span className="text-sm text-foreground">{check}</span>
            </label>
          ))}
        </fieldset>

        {home.courier.sealsRequired ? (
          <div className={`${neighborCard} flex items-center gap-3 p-4`}>
            <ShieldCheck className={`h-6 w-6 shrink-0 ${fewSeals ? "text-red-600" : "text-accent"}`} aria-hidden />
            <p className="text-sm text-foreground">
              Te quedan <span className="font-bold">{home.courier.sealsLeft}</span> sellos. {fewSeals ? `Con menos de ${MIN_SEALS} no se abre turno: pide otro rollo.` : ""}
            </p>
          </div>
        ) : null}
      </main>
      <StickyFooter>
        <button type="button" disabled={!ready || courier.busy === "turno"} onClick={() => selfie && void courier.startShift({ zoneId, float, selfie })} className={bigPrimary}>
          {courier.busy === "turno" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
          {courier.busy === "turno" ? "Abriendo…" : "Empezar"}
        </button>
      </StickyFooter>
    </>
  );
}
