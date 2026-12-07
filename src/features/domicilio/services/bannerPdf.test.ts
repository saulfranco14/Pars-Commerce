import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { buildBannerPdf } from "@/features/domicilio/services/bannerPdf";

const base = {
  url: "https://tlaco.app/a-domicilio/negocio/tacos-lupita?utm_source=lona",
  shortLink: "tlaco.app/cerca",
  logoPng: readFileSync(join(process.cwd(), "public/tlaco-logo.png")),
  photoJpeg: null,
};

describe("lona", () => {
  it("mide 2 × 1 metros y cabe un nombre largo", async () => {
    const cases = {
      lupita: await buildBannerPdf({ ...base, name: "Tacos Lupita", starLine: "Taco de suadero, $18", hoursLine: "Martes a domingo, 6 a 11 pm", color: "#7a1f35" }),
      larga: await buildBannerPdf({ ...base, name: "Pollería y Recaudería Doña Leticia Hernández", starLine: "Pechuga, $130 el kilo", hoursLine: "Lunes a sábado, 7 am a 4 pm", color: "#f5d90a" }),
    };
    for (const [name, bytes] of Object.entries(cases)) {
      const pdf = await PDFDocument.load(bytes);
      const { width, height } = pdf.getPage(0).getSize();
      expect(Math.round((width / 72) * 25.4)).toBe(2000);
      expect(Math.round((height / 72) * 25.4)).toBe(1000);
      // BANNER_PREVIEW_DIR=<folder> keeps the files to look at them.
      if (process.env.BANNER_PREVIEW_DIR) writeFileSync(join(process.env.BANNER_PREVIEW_DIR, `lona-${name}.pdf`), bytes);
    }
  });
});
