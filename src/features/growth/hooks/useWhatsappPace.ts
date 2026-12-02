import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";

import { whatsappPace } from "@/features/growth/helpers/whatsappPace";
import { saveWhatsappPause, whatsappPaceKey } from "@/features/growth/services/growthClient";
import { swrFetcher } from "@/lib/swrFetcher";

import type { WhatsappPaceInput, WhatsappPauseChoice } from "@/features/growth/interfaces/whatsappPace";

/** This person's WhatsApp pace, recomputed every second while a countdown runs. */
export function useWhatsappPace() {
  const { data, error, mutate } = useSWR<WhatsappPaceInput>(whatsappPaceKey, swrFetcher, { revalidateOnFocus: true });
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [pauseError, setPauseError] = useState<string | null>(null);
  const pace = data ? whatsappPace(data, now) : null;
  const ticking = Boolean(pace?.waitUntil);

  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [ticking]);

  /** A send counts at once, so the wait starts without asking the server. */
  const noteSent = useCallback(() => {
    const at = new Date();
    setNow(at);
    void mutate((current) => (current ? { ...current, sentToday: current.sentToday + 1, recent: [at.toISOString(), ...current.recent] } : current), { revalidate: false });
  }, [mutate]);

  const seed = useCallback((input: WhatsappPaceInput) => {
    setNow(new Date());
    void mutate(input, { revalidate: false });
  }, [mutate]);

  async function pause(choice: WhatsappPauseChoice | null): Promise<boolean> {
    setBusy(true);
    setPauseError(null);
    try {
      seed(await saveWhatsappPause(choice));
      return true;
    } catch (err) {
      setPauseError(err instanceof Error ? err.message : "No se guardó la pausa. Vuelve a intentarlo.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { pace, loading: !data && !error, error, noteSent, seed, pause, busy, pauseError, clearPauseError: () => setPauseError(null) };
}
