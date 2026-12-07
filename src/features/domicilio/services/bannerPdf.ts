import "server-only";

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";

import type { BannerData } from "@/features/domicilio/interfaces/banner";

// Laid out on the approved 1800 × 900 board and printed at 2 × 1 m.
const BOARD_W = 1800;
const BOARD_H = 900;
const PAGE_W = (2000 / 25.4) * 72;
const S = PAGE_W / BOARD_W;
const PAGE_H = BOARD_H * S;
const BAR_H = 130;
const QR_COLUMN = 520;
const PHOTO_COLUMN = 560;
const INK = "#0f1c33";
const BRAND = "#3483fa";

function color(hex: string): RGB {
  const value = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1] ?? BRAND.slice(1);
  return rgb(parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255);
}

/** Light panels get dark letters so the name always reads from across the street. */
function isLight(hex: string): boolean {
  const { red, green, blue } = color(hex);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.6;
}

/** Board coordinates (top-left, px) to PDF points (bottom-left). */
const at = (x: number, y: number, height = 0) => ({ x: x * S, y: PAGE_H - (y + height) * S });

function text(page: PDFPage, value: string, font: PDFFont, size: number, x: number, top: number, ink: RGB) {
  page.drawText(value, { ...at(x, top + size * 0.8), size: size * S, font, color: ink });
}

/** Splits into at most maxLines lines that fit, shrinking from size down to minSize. */
function fitLines(value: string, font: PDFFont, maxWidth: number, size: number, minSize: number, maxLines: number): { lines: string[]; size: number } {
  const words = value.trim().split(/\s+/);
  for (let current = size; current >= minSize; current -= 4) {
    const lines: string[] = [];
    for (const word of words) {
      const last = lines[lines.length - 1];
      if (last && font.widthOfTextAtSize(`${last} ${word}`, current) <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    if (lines.length <= maxLines && lines.every((line) => font.widthOfTextAtSize(line, current) <= maxWidth)) return { lines, size: current };
  }
  return { lines: [value.slice(0, 40)], size: minSize };
}

function drawQr(page: PDFPage, url: string, x: number, y: number, size: number, ink: RGB) {
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const quiet = 2;
  const cell = size / (count + quiet * 2);
  page.drawRectangle({ ...at(x, y, size), width: size * S, height: size * S, color: rgb(1, 1, 1) });
  for (let row = 0; row < count; row++) {
    let start = -1;
    for (let column = 0; column <= count; column++) {
      const dark = column < count && qr.modules.get(row, column);
      if (dark && start < 0) start = column;
      if (!dark && start >= 0) {
        const left = x + (start + quiet) * cell;
        const top = y + (row + quiet) * cell;
        // A hair of overlap so printers never leave white seams between modules.
        page.drawRectangle({ ...at(left, top, cell), width: (column - start) * cell * S + 0.5, height: cell * S + 0.5, color: ink });
        start = -1;
      }
    }
  }
}

export async function buildBannerPdf(data: BannerData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Lona de ${data.name}`);
  pdf.setProducer("Tlaco");
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const ink = color(INK);
  const white = rgb(1, 1, 1);
  const panel = color(data.color ?? BRAND);
  const onPanel = isLight(data.color ?? BRAND) ? ink : white;
  const bodyH = BOARD_H - BAR_H;
  const panelW = BOARD_W - QR_COLUMN - (data.photoJpeg ? PHOTO_COLUMN : 0);

  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: white });
  page.drawRectangle({ ...at(0, 0, bodyH), width: panelW * S, height: bodyH * S, color: panel });

  const name = fitLines(data.name, bold, panelW - 140, 190, 90, 3);
  const nameLine = name.size * 0.93;
  const star = data.starLine ? fitLines(data.starLine, bold, panelW - 140, 54, 36, 2) : null;
  const starBlock = star ? 44 + star.lines.length * star.size * 1.15 : 0;
  let top = (bodyH - (name.lines.length * nameLine + starBlock)) / 2;
  for (const line of name.lines) {
    text(page, line, bold, name.size, 70, top, onPanel);
    top += nameLine;
  }
  if (star) {
    top += 44;
    for (const line of star.lines) {
      text(page, line, bold, star.size, 70, top, onPanel);
      top += star.size * 1.15;
    }
  }

  if (data.photoJpeg) {
    const photo = await pdf.embedJpg(data.photoJpeg);
    page.drawImage(photo, { ...at(panelW, 0, bodyH), width: PHOTO_COLUMN * S, height: bodyH * S });
  }

  const qrLeft = BOARD_W - QR_COLUMN;
  const qrSize = 390;
  const blockTop = (bodyH - (56 + 22 + qrSize + 22 + 30)) / 2;
  const centered = (value: string, font: PDFFont, size: number, y: number) =>
    text(page, value, font, size, qrLeft + (QR_COLUMN - font.widthOfTextAtSize(value, size)) / 2, y, ink);
  centered("Pide a tu casa", bold, 56, blockTop);
  drawQr(page, data.url, qrLeft + (QR_COLUMN - qrSize) / 2, blockTop + 56 + 22, qrSize, ink);
  centered("Escanea con tu cámara", regular, 30, blockTop + 56 + 22 + qrSize + 22);

  page.drawRectangle({ ...at(0, bodyH, BAR_H), width: PAGE_W, height: BAR_H * S, color: ink });
  const barText = bodyH + (BAR_H - 42) / 2;
  if (data.hoursLine) text(page, fitLines(data.hoursLine, bold, 900, 42, 28, 1).lines[0], bold, 42, 70, barText, white);
  const logo = await pdf.embedPng(data.logoPng);
  const logoH = 64;
  const logoW = (logo.width / logo.height) * logoH;
  const pad = 14;
  const logoLeft = BOARD_W - 70 - logoW - pad * 2;
  page.drawRectangle({ ...at(logoLeft, bodyH + (BAR_H - logoH) / 2 - pad, logoH + pad * 2), width: (logoW + pad * 2) * S, height: (logoH + pad * 2) * S, color: white });
  page.drawImage(logo, { ...at(logoLeft + pad, bodyH + (BAR_H - logoH) / 2, logoH), width: logoW * S, height: logoH * S });
  const short = data.shortLink;
  text(page, short, bold, 42, logoLeft - 28 - bold.widthOfTextAtSize(short, 42), barText, white);

  return pdf.save();
}
