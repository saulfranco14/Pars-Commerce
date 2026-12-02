/**
 * Prints the flyer (media carta, front and back) with a real QR for one team member.
 *
 *   npx tsx scripts/flyer/buildFlyerPdf.ts --code ac0218a8 --out docs/volantes/volante-tlaco.pdf
 *
 * The code is the first 8 hex of the member's user id (see flyerCode); the QR opens
 * https://tlaco.app/empieza?v=<code> and the printed short link stays tlaco.app/empieza.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import QRCode from "qrcode";
import { chromium } from "playwright";

const SITE = "https://tlaco.app";
const SHORT_LINK = "tlaco.app/empieza";

function arg(name: string, fallback?: string): string {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : fallback;
  if (!value) throw new Error(`Falta --${name}`);
  return value;
}

async function main() {
  const code = arg("code").toLowerCase();
  if (!/^[0-9a-f]{8}$/.test(code)) throw new Error("--code son los 8 primeros hex del id del miembro");
  const out = resolve(arg("out", "docs/volantes/volante-tlaco.pdf"));
  const root = resolve(__dirname, "../..");

  const qr = await QRCode.toString(`${SITE}/empieza?v=${code}`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0f1c33", light: "#ffffff" } });
  const logo = `data:image/png;base64,${readFileSync(resolve(root, "public/tlaco-logo.png")).toString("base64")}`;
  const html = readFileSync(resolve(__dirname, "volante.html"), "utf8")
    .replaceAll("{{LOGO}}", logo)
    .replaceAll("{{QR}}", qr)
    .replaceAll("{{URL}}", SHORT_LINK);

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, await page.pdf({ width: "5.5in", height: "8.5in", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } }));
  await page.setViewportSize({ width: 528, height: 816 });
  await page.screenshot({ path: out.replace(/\.pdf$/, "-frente.png"), clip: { x: 0, y: 0, width: 528, height: 816 } });
  await browser.close();
  console.log(`Listo: ${out}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
