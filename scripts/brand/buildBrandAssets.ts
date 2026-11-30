/**
 * Every browser, home-screen and search icon, and every share image of /soluciones, carries the full Tlaco
 * wordmark drawn from public/tlaco-logo.svg.
 *   npx tsx scripts/brand/buildBrandAssets.ts
 * Re-run after the logo or a solution photo changes; the outputs are committed.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

import { SOLUTIONS } from "@/features/solutions/solutionCatalog";
import { solutionShareImage } from "@/features/solutions/helpers/solutionShareImage";

const LOGO = readFileSync("public/tlaco-logo.svg", "utf8");
const LOGO_W = 177;
const LOGO_H = 66;

/** The wordmark centered on a white square; `width` is the share of the side it spans. */
function squareSvg(width: number): string {
  const side = LOGO_W / width;
  const inner = LOGO.replace(/<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}">
  <rect width="${side}" height="${side}" fill="#ffffff"/>
  <svg x="${(side - LOGO_W) / 2}" y="${(side - LOGO_H) / 2}" width="${LOGO_W}" height="${LOGO_H}" viewBox="0 0 ${LOGO_W} ${LOGO_H}">${inner}</svg>
</svg>`;
}

function png(size: number, width: number): Promise<Buffer> {
  return sharp(Buffer.from(squareSvg(width)), {
    density: 72 * Math.ceil(size / 64),
  })
    .resize(size, size)
    .png()
    .toBuffer();
}

/** The solution photo with the wordmark on a white card; JPEG keeps it light enough for WhatsApp. */
async function shareImage(photo: string): Promise<Buffer> {
  const logo = await sharp(Buffer.from(LOGO), { density: 288 })
    .resize({ width: 300 })
    .png()
    .toBuffer();
  const card = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="152"><rect width="360" height="152" rx="28" fill="#ffffff"/></svg>`,
  );
  const logoHeight = Math.round((300 * LOGO_H) / LOGO_W);
  return sharp(`public${photo}`)
    .resize(1200, 630, { fit: "cover", position: "attention" })
    .composite([
      { input: card, left: 48, top: 48 },
      { input: logo, left: 78, top: 48 + Math.round((152 - logoHeight) / 2) },
    ])
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
}

/** ICO with PNG frames, which every current browser reads. */
function ico(frames: Array<{ size: number; data: Buffer }>): Buffer {
  const header = Buffer.alloc(6 + frames.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = header.length;
  frames.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...frames.map((frame) => frame.data)]);
}

// Small sizes fill the width so the letters keep a few pixels; large ones stay inside the maskable safe zone.
const TIGHT = 0.96;
const SAFE = 0.74;

async function main() {
  const small = await Promise.all(
    [16, 32, 48].map(async (size) => ({ size, data: await png(size, TIGHT) })),
  );
  writeFileSync("src/app/favicon.ico", ico(small));
  writeFileSync("public/favicon-16x16.png", small[0].data);
  writeFileSync("public/favicon-32x32.png", small[1].data);
  writeFileSync("public/favicon-48x48.png", small[2].data);
  writeFileSync("public/apple-touch-icon.png", await png(180, SAFE));
  writeFileSync("public/android-chrome-192x192.png", await png(192, SAFE));
  writeFileSync("public/android-chrome-512x512.png", await png(512, SAFE));
  mkdirSync("public/og/soluciones", { recursive: true });
  for (const solution of SOLUTIONS) {
    writeFileSync(
      `public${solutionShareImage(solution.path)}`,
      await shareImage(solution.heroImage),
    );
  }
  console.log(
    `Íconos y ${SOLUTIONS.length} vistas previas de soluciones generados con el logo completo.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
