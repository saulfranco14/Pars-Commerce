"use client";

import { useState } from "react";

import { useSignaturePad } from "@/features/domicilio/hooks/useSignaturePad";
import { signPermission } from "@/features/domicilio/services/businessApi";

import type { BusinessDetail } from "@/features/domicilio/interfaces/business";

/** What the owner accepts, read aloud if they ask, and their signature. Signing publishes the business. */
export function usePermissionStep(business: BusinessDetail, onSigned: (next: BusinessDetail) => void) {
  const pad = useSignaturePad();
  const [signedBy, setSignedBy] = useState(business.contact_name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function readAloud(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = "es-MX";
    window.speechSynthesis.speak(voice);
  }

  async function sign() {
    setError(null);
    if (signedBy.trim().length < 2) return setError("Escribe quién firma.");
    if (pad.empty) return setError("Pide que firme en el recuadro.");
    setSaving(true);
    try {
      onSigned(await signPermission(business.tenant_id, { signedBy: signedBy.trim(), signature: pad.toDataUrl() }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar el permiso.");
    } finally {
      setSaving(false);
    }
  }

  return { pad, signedBy, setSignedBy, saving, error, clearError: () => setError(null), readAloud, sign };
}
