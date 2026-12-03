import "server-only";

import { ImageResponse } from "next/og";

import { OG_FONT_FAMILY, loadAdFonts } from "@/features/growth/services/adImageService";

import type { ParaProspectData } from "@/features/growth/interfaces/paraAds";
import type { ParaPage } from "@/features/growth/interfaces/paraPages";

const SIZE = { width: 1200, height: 630 };

const CARD: Record<Exclude<ParaPage, "anuncios">, { line: (name: string) => string; detail: string }> = {
  tienda: { line: (name) => name, detail: "Pruebe su tienda: haga un pedido" },
  visita: { line: (name) => `¿Cuándo pasamos a ${name}?`, detail: "Elija día y hora. 15 minutos, sin costo" },
  guardar: { line: (name) => name, detail: "Su tienda ya está armada. Guárdela" },
};

/** The picture under the store, visit and save links: their name on their color, over a shop like theirs. */
export async function renderParaCard(data: ParaProspectData | null, page: Exclude<ParaPage, "anuncios">): Promise<ImageResponse> {
  const name = data?.displayName ?? "su negocio";
  const copy = CARD[page];
  const line = copy.line(page === "visita" ? name : name.charAt(0).toUpperCase() + name.slice(1));
  const color = page === "visita" ? "#2465d3" : data?.store.color ?? "#1f4fb8";
  // Only the store shows the shop; the three links must look different in the chat.
  const photo = page === "tienda" ? data?.store.heroUrl ?? null : null;
  return new ImageResponse(
    (
      <div style={{ ...SIZE, display: "flex", position: "relative", background: color, color: "#ffffff", fontFamily: OG_FONT_FAMILY }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- next/og draws plain img only.
          <img src={photo} alt="" width={1200} height={1500} style={{ position: "absolute", top: -120, left: 0, width: 1200, height: 1500, objectFit: "cover" }} />
        ) : null}
        {photo ? <div style={{ position: "absolute", top: 0, left: 0, ...SIZE, display: "flex", backgroundImage: "linear-gradient(180deg, rgba(12,8,6,0.05) 0%, rgba(12,8,6,0.9) 100%)" }} /> : null}
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "flex-end", width: "100%", height: "100%", padding: "0 72px 64px" }}>
          <div style={{ display: "flex", fontSize: line.length > 30 ? 84 : 116, fontWeight: 800, lineHeight: 1, letterSpacing: -4 }}>{line}</div>
          <div style={{ display: "flex", marginTop: 30 }}>
            <div style={{ display: "flex", fontSize: 36, fontWeight: 800, padding: "16px 34px", borderRadius: 999, background: "#ffffff", color: page === "visita" ? "#174bb0" : color }}>{copy.detail}</div>
          </div>
        </div>
      </div>
    ),
    { ...SIZE, fonts: await loadAdFonts() },
  );
}
