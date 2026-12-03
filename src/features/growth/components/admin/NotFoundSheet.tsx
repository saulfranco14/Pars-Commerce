"use client";

import { useEffect, useState } from "react";

import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";
import { FormSheet } from "@/components/ui/FormSheet";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";

import { buildWaLink } from "@/features/growth/helpers/buildWaLink";
import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { currentPoint } from "@/features/growth/helpers/geolocate";
import { greetingFor, mexicoHour } from "@/features/growth/helpers/templateVars";
import { sameTabOnPhones } from "@/features/growth/helpers/openWhatsapp";
import { isGenericBusinessName } from "@/features/growth/helpers/formatBusinessName";

import type { NotFoundSheetProps, PlaceIssue } from "@/features/growth/interfaces/leadPlace";

const OPTIONS: Array<{ value: PlaceIssue; label: string; hint: string }> = [
  { value: "ask_location", label: "Pedirle su ubicación", hint: "Abre WhatsApp con el mensaje listo." },
  { value: "moved", label: "Está en otro lugar", hint: "Mueve el punto a donde estás parado ahora." },
  { value: "closed", label: "Estaba cerrado", hint: "Te lo recordamos en 2 días, a otra hora." },
  { value: "gone", label: "Ya no existe", hint: "Sale de tus listas y del mapa." },
];

/** «No lo encontré»: one choice that is kept for the next visit, plus what to look for. */
export function NotFoundSheet({ isOpen, lead, name, senderName, busy, onClose, onSave }: NotFoundSheetProps) {
  const canAsk = Boolean(lead.phone_e164) && lead.phone_status !== "sin_whatsapp" && lead.phone_status !== "equivocado";
  const [issue, setIssue] = useState<PlaceIssue | null>(null);
  const [reference, setReference] = useState("");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIssue(canAsk ? "ask_location" : "moved");
    setReference(lead.reference ?? "");
    setError(null);
  }, [isOpen, canAsk, lead.reference]);

  const street = lead.address ? formatBusinessName(lead.address) : null;
  const known = isGenericBusinessName(lead.business_name) ? "" : ` a ${name}`;
  const message = `${greetingFor(mexicoHour(new Date()))}. Soy ${senderName}, de Tlaco. Ando por ${street ?? "su calle"} y quiero pasar${known}. ¿Me comparte su ubicación, por favor?`;
  const extra = reference.trim() !== (lead.reference ?? "") ? { reference: reference.trim() } : {};

  async function save() {
    setError(null);
    if (issue !== "moved") {
      if (await onSave(issue, extra)) onClose();
      return;
    }
    setLocating(true);
    try {
      const point = await currentPoint();
      if (await onSave("moved", { ...extra, ...point })) onClose();
    } catch {
      setError("No pudimos leer tu ubicación. Revisa el permiso del navegador e intenta de nuevo.");
    } finally {
      setLocating(false);
    }
  }

  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`¿Qué pasó con ${name}?`}
      description="Lo que elijas queda guardado para la próxima visita."
      footer={
        issue === "ask_location" && lead.phone_e164 ? (
          <a
            href={buildWaLink(lead.phone_e164, message)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => {
              void onSave("ask_location", { ...extra, asked: true });
              onClose();
              sameTabOnPhones(event);
            }}
            className={`${adminActionButtonPrimary} min-h-12 w-full`}
          >
            Pedir
          </a>
        ) : (
          <button type="button" disabled={busy || locating || !issue} onClick={() => void save()} className={`${adminActionButtonPrimary} min-h-12 w-full`}>
            {locating ? "Ubicándote…" : busy ? "Guardando…" : "Guardar"}
          </button>
        )
      }
    >
      <div className="grid gap-4">
        {error ? <Notification tone="error" message={error} /> : null}
        <div role="radiogroup" aria-label="Qué pasó" className="grid gap-2">
          {OPTIONS.filter((option) => option.value !== "ask_location" || canAsk).map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={issue === option.value}
              onClick={() => setIssue(option.value)}
              className={`min-h-16 cursor-pointer rounded-2xl border-2 px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent ${issue === option.value ? "border-accent bg-accent/8" : "border-border bg-surface hover:border-accent/40"}`}
            >
              <span className="block text-base font-bold text-foreground">{option.label}</span>
              <span className="block text-sm text-muted-foreground">{option.hint}</span>
            </button>
          ))}
        </div>
        {issue === "ask_location" ? <p className="rounded-2xl bg-border-soft/50 px-3.5 py-3 text-sm leading-relaxed text-foreground">{message}</p> : null}
        {issue !== "gone" ? <FormInput label="Referencia para la próxima" value={reference} maxLength={160} placeholder="Entre qué calles, frente a qué, color del local" onChange={(event) => setReference(event.target.value)} /> : null}
      </div>
    </FormSheet>
  );
}
