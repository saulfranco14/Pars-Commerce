import { useCallback, useState } from "react";
import useSWR, { useSWRConfig } from "swr";

import { assignLeads, followUpLead, isBoardKey, isLeadsListKey, leadKey, patchLead, updateLeadPlace } from "@/features/growth/services/growthClient";
import { saveVisitResult } from "@/features/growth/services/visitClient";
import { swrFetcher } from "@/lib/swrFetcher";

import type { FollowUpAction, FollowUpInput, LeadDetail, LeadOutcome } from "@/features/growth/interfaces/lead";
import type { PlaceInput, PlaceIssue } from "@/features/growth/interfaces/leadPlace";
import type { SentWhatsapp } from "@/features/growth/interfaces/whatsapp";

const FOLLOW_UP_NOTICE: Record<FollowUpAction, string> = {
  schedule_visit: "Cita agendada. Ya está en la columna «Cita agendada».",
  reschedule_visit: "Cita cambiada.",
  cancel_visit: "Cita cancelada: regresa a «Respondió».",
  remind: "Listo, te lo recordamos en esa fecha.",
  pause: "Pausado. Vuelve a «Para hoy» en la fecha que elegiste.",
  resume: "Reactivado.",
  note: "Nota guardada.",
};

const PLACE_NOTICE: Record<PlaceIssue, string> = {
  ask_location: "Quedó en el historial que le pediste su ubicación.",
  moved: "Listo, el punto quedó donde estás.",
  closed: "Te lo recordamos en 2 días.",
  gone: "Ya no sale en tus listas ni en el mapa.",
};

const OUTCOME_NOTICE: Partial<Record<LeadOutcome, string>> = {
  whatsapp_sent: "Quedó como enviado. Su seguimiento queda en 3 días.",
  whatsapp_replied: "Pasó a «Respondió». Contéstale o agenda la cita.",
  email_replied: "Pasó a «Respondió». Contéstale o agenda la cita.",
  no_whatsapp: "Marcado sin WhatsApp: sigue por correo o visita.",
  wrong_number: "Marcado como número equivocado: sigue por correo o visita.",
  not_interested: "Dado de baja. Ya no aparece en «Por trabajar».",
};

export function useGrowthLead(id: string) {
  const { data, error, isLoading, mutate } = useSWR<LeadDetail>(leadKey(id), swrFetcher);
  const { mutate: mutateGlobal } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const clearNotice = useCallback(() => setNotice(null), []);

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    try {
      await action();
      setNotice({ tone: "success", message: success });
      await Promise.all([mutate(), mutateGlobal(isLeadsListKey), mutateGlobal(isBoardKey)]);
      return true;
    } catch (err) {
      setNotice({ tone: "error", message: err instanceof Error ? err.message : "No pudimos guardar el cambio." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    detail: data,
    error,
    isLoading,
    busy,
    notice,
    clearNotice,
    markOutcome: async (outcome: LeadOutcome, reason?: string, sent?: SentWhatsapp) => {
      return run(() => patchLead(id, { outcome, reason, sent }, { keepalive: outcome === "whatsapp_sent" }), OUTCOME_NOTICE[outcome] ?? "Listo, quedó registrado.");
    },
    followUp: (input: FollowUpInput) => run(() => followUpLead(id, input), FOLLOW_UP_NOTICE[input.action]),
    snooze: (days: number | null) => run(() => patchLead(id, { snoozeDays: days }), days ? `Pausado ${days} días.` : "Reactivado."),
    updatePhone: (phone: string) => run(() => patchLead(id, { phone }), "Teléfono actualizado. Vuelve a la fila de WhatsApp."),
    logReply: (reply: string) => run(() => patchLead(id, { outcome: "whatsapp_replied", reply }), "Quedó su respuesta en la conversación."),
    reassign: (ownerId: string | null) => run(() => assignLeads([id], ownerId), ownerId ? "Listo, ya lo trabaja otra persona." : "Quedó sin asignar."),
    refresh: () => Promise.all([mutate(), mutateGlobal(isLeadsListKey), mutateGlobal(isBoardKey)]),
    updateGiro: (giro: string) => run(() => patchLead(id, { giro }), "Giro actualizado. Sus anuncios y su tienda ya son de ese giro."),
    setPhotos: (photos: boolean) => run(() => patchLead(id, { photos }), photos ? "Sus páginas ya llevan las fotos de su giro." : "Sus páginas ya van sin foto, con su color."),
    updatePlace: (input: PlaceInput) => run(() => updateLeadPlace(id, input), "Referencia guardada."),
    /** «No lo encontré»: the reference first, then what happened. */
    reportPlace: (issue: PlaceIssue | null, input: PlaceInput) =>
      run(async () => {
        if (Object.keys(input).length) await updateLeadPlace(id, input);
        if (issue === "closed") await saveVisitResult(id, "closed");
        if (issue === "gone") await patchLead(id, { outcome: "visit_closed" });
      }, issue ? PLACE_NOTICE[issue] : "Referencia guardada."),
  };
}
