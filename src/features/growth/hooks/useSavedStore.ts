"use client";

import { useEffect, useRef, useState } from "react";

import { saveFiles, shareFiles } from "@/features/growth/helpers/adFiles";
import { storeSignFile } from "@/features/growth/helpers/storeSignFile";
import { prospectAdImageUrl } from "@/features/growth/services/adsClient";

import type { SavedStore } from "@/features/growth/interfaces/paraAds";

type Notice = { tone: "success" | "info" | "error"; message: string } | null;

async function fetchAd(tenantId: string): Promise<File> {
  const response = await fetch(prospectAdImageUrl(tenantId, "prod"), { cache: "no-store" });
  if (!response.ok) throw new Error(`ad: ${response.status}`);
  return new File([await response.blob()], "anuncio.png", { type: "image/png" });
}

/** First moves after saving: the ad with the store's link to their Estado, and the sign for the counter. */
export function useSavedStore(saved: SavedStore, color: string, fontFamily: string) {
  const [busy, setBusy] = useState<"share" | "sign" | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const ad = useRef<Promise<File> | null>(null);
  const qr = useRef<HTMLCanvasElement>(null);

  // Ready before the tap: an iPhone only opens its share sheet inside it.
  useEffect(() => {
    ad.current = fetchAd(saved.tenantId);
    ad.current.catch(() => { ad.current = null; });
  }, [saved.tenantId]);

  async function share() {
    setBusy("share");
    setNotice(null);
    try {
      const file = await (ad.current ??= fetchAd(saved.tenantId));
      const outcome = await shareFiles([file], `Pídanos aquí: https://${saved.storeUrl}`);
      if (outcome === "unsupported") {
        await saveFiles([file]);
        setNotice({ tone: "info", message: "Su anuncio se descargó. Súbalo a su Estado con el link de su tienda." });
      }
    } catch {
      setNotice({ tone: "error", message: "No se pudo compartir. Intente de nuevo." });
    } finally {
      setBusy(null);
    }
  }

  async function downloadSign() {
    if (!qr.current) return;
    setBusy("sign");
    setNotice(null);
    try {
      await saveFiles([await storeSignFile({ name: saved.name, color, url: saved.storeUrl, qr: qr.current, fontFamily })]);
      setNotice({ tone: "success", message: "Su letrero se descargó. Imprímalo a color en media carta." });
    } catch {
      setNotice({ tone: "error", message: "No se pudo descargar. Intente de nuevo." });
    } finally {
      setBusy(null);
    }
  }

  return { busy, notice, clearNotice: () => setNotice(null), qr, share, downloadSign };
}
