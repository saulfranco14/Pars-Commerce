"use client";

import { useState } from "react";
import { Delete, Navigation, Phone } from "lucide-react";

import { useDoorWait } from "@/features/domicilio/hooks/useDoorWait";
import { PhotoInput } from "@/features/domicilio/components/comun/PhotoInput";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { FormInput } from "@/components/ui/FormInput";
import { FormSheet } from "@/components/ui/FormSheet";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonIcon, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { mapsLink } from "@/features/domicilio/helpers/courierStop";

import type { CourierRequestProps } from "@/features/domicilio/interfaces/courierComponents";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "borrar"];
const keyClass = "flex h-14 cursor-pointer items-center justify-center rounded-2xl border border-border bg-surface text-2xl font-bold tabular-nums active:bg-border-soft disabled:opacity-40";

/** R09 and G71: the code at the door, or «Nadie abre» after five minutes with a photo of the door. */
export function DoorScreen({ courier, request }: CourierRequestProps) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [nobodyOpen, setNobodyOpen] = useState(false);
  const [doorPhoto, setDoorPhoto] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const wait = useDoorWait(request.id);
  const phone = request.recipientPhone ?? request.contactPhone;

  const press = (digit: string) => {
    setResult(null);
    if (digit === "borrar") setCode(code.slice(0, -1));
    else if (code.length < 4) setCode(code + digit);
  };

  const deliver = async () => {
    const done = await courier.deliver(request, code);
    if (done && !done.ok) {
      setCode("");
      setResult(done.attemptsLeft ? `Ese no es. Te quedan ${done.attemptsLeft} intentos.` : "Ya no quedan intentos. Llama a Tlaco.");
    }
  };

  const nobody = async () => {
    const done = await courier.actWithPhoto(request.id, { action: "nadie_abre", note: note.trim() || null, photo: doorPhoto });
    if (done) setNobodyOpen(false);
  };

  return (
    <>
      <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-5`}>
        <div className="grid gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Pide su código</h1>
          <p className="text-sm text-muted-foreground">Estás con {request.recipientName ?? request.firstName}.</p>
        </div>
        {courier.actionError ? <Notification tone="error" message={courier.actionError} /> : null}
        {result ? <Notification tone="warning" message={result} /> : null}

        <p className="flex justify-center gap-2" aria-live="polite" aria-label={`Código: ${code.split("").join(" ") || "vacío"}`}>
          {[0, 1, 2, 3].map((index) => (
            <span key={index} className={`flex h-16 w-12 items-center justify-center rounded-xl text-4xl font-bold tabular-nums ${code[index] ? "bg-accent/10 text-accent" : "border-2 border-border"}`}>
              {code[index] ?? ""}
            </span>
          ))}
        </p>

        <div className="grid grid-cols-3 gap-2">
          {KEYS.map((digit, index) =>
            digit === "" ? (
              <span key={index} />
            ) : (
              <button key={digit} type="button" aria-label={digit === "borrar" ? "Borrar" : digit} disabled={request.codeAttemptsLeft === 0} onClick={() => press(digit)} className={keyClass}>
                {digit === "borrar" ? <Delete className="h-6 w-6" aria-hidden /> : digit}
              </button>
            ),
          )}
        </div>

        <div className={`${neighborCard} flex items-center gap-3 p-4`}>
          <span className="grid min-w-0 flex-1">
            <span className="truncate text-sm font-semibold">{request.address}</span>
            {request.reference ? <span className="truncate text-xs text-muted-foreground">{request.reference}</span> : null}
          </span>
          {request.lat !== null && request.lng !== null ? (
            <a href={mapsLink({ lat: request.lat, lng: request.lng })} target="_blank" rel="noreferrer" aria-label="Ruta" className={adminActionButtonIcon}>
              <Navigation className="h-4 w-4" aria-hidden />
            </a>
          ) : null}
          <a href={`tel:${phone}`} aria-label="Llamar" className={adminActionButtonIcon}>
            <Phone className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </main>
      <StickyFooter>
        <div className={actionPair}>
          <button type="button" onClick={() => setNobodyOpen(true)} className={adminActionButtonSecondary}>
            Nadie abre
          </button>
          <button type="button" disabled={code.length !== 4 || courier.busy !== null} onClick={() => void deliver()} className={adminActionButtonPrimary}>
            Entregar
          </button>
        </div>
      </StickyFooter>

      <FormSheet
        isOpen={nobodyOpen}
        onClose={() => setNobodyOpen(false)}
        title="Nadie abre"
        footer={
          <div className={actionPair}>
            <a href={`tel:${phone}`} className={adminActionButtonSecondary}>
              Llamar
            </a>
            <button type="button" disabled={!wait.done || !doorPhoto || courier.busy !== null} onClick={() => void nobody()} className={adminActionButtonPrimary}>
              Cerrar
            </button>
          </div>
        }
      >
        <div className="grid gap-4">
          <p className="text-4xl font-bold tracking-tight tabular-nums">{wait.label}</p>
          <p className="text-sm text-muted-foreground">{wait.done ? "Ya puedes cerrar la entrega. Llévate la compra de regreso." : "Puedes cerrar la entrega después de 5 minutos. Toca la puerta y llama 2 veces."}</p>
          <PhotoInput title="Foto de la puerta" hint="Sin personas" capture="environment" file={doorPhoto} onChange={setDoorPhoto} />
          <FormInput label="Nota" optional value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} />
        </div>
      </FormSheet>
    </>
  );
}
