import { AD_KINDS } from "@/features/growth/constants/prospectAds";

import type { AdKind } from "@/features/growth/interfaces/prospectAds";

export type ShareOutcome = "shared" | "cancelled" | "unsupported";

/** The four ad PNGs, in sending order, as files the browser can save or share. */
export async function fetchAdFiles(urlFor: (kind: AdKind) => string): Promise<File[]> {
  return Promise.all(
    AD_KINDS.map(async (kind, index) => {
      const response = await fetch(urlFor(kind), { cache: "no-store" });
      if (!response.ok) throw new Error(`ad ${kind}: ${response.status}`);
      return new File([await response.blob()], `anuncio-${index + 1}-${kind}.png`, { type: "image/png" });
    }),
  );
}

/** One save per file, spaced so phones don't drop the later ones. */
export async function saveFiles(files: File[]): Promise<void> {
  for (const file of files) {
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
}

/** The phone's share sheet with the images (WhatsApp, Estado…); some browsers can't share files. */
export async function shareFiles(files: File[], text?: string): Promise<ShareOutcome> {
  if (!navigator.canShare?.({ files })) return "unsupported";
  try {
    await navigator.share({ files, ...(text ? { text } : {}) });
    return "shared";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    throw error;
  }
}

export type SaveOutcome = "photos" | "downloads" | "cancelled" | "retry";

/** iPhone and iPad, including iPads that report themselves as a Mac. */
export function isAppleMobile(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * An iPhone keeps downloads in Archivos, where WhatsApp's Estado never looks; its share sheet has
 * «Guardar imágenes», which puts them in Fotos. Everything else downloads them.
 */
export async function saveAdFiles(files: File[]): Promise<SaveOutcome> {
  if (isAppleMobile(navigator.userAgent, navigator.maxTouchPoints)) {
    try {
      const outcome = await shareFiles(files);
      if (outcome === "shared") return "photos";
      if (outcome === "cancelled") return "cancelled";
    } catch (error) {
      // Safari drops the tap if the files took too long; they are ready now, so a second tap works.
      if (error instanceof DOMException && error.name === "NotAllowedError") return "retry";
      throw error;
    }
  }
  await saveFiles(files);
  return "downloads";
}
