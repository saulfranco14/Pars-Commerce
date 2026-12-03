// Half letter at 200 dpi: prints sharp on any paper size.
const WIDTH = 1100;
const HEIGHT = 1700;
const MARGIN = 90;
const FONT = "Plus Jakarta Sans, Inter, Arial, sans-serif";

/** Breaks a name into lines that fit the width at that size. */
export function signLines(measure: (text: string) => number, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && measure(`${last} ${word}`) <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** The counter sign as a PNG ready to print: name, QR and what to do with it. */
export async function storeSignFile(input: { name: string; color: string; url: string; qr: HTMLCanvasElement; fontFamily?: string }): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const family = input.fontFamily ?? FONT;
  await document.fonts?.load(`800 120px ${family}`).catch(() => undefined);

  context.fillStyle = input.color;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "#ffffff";
  context.textAlign = "center";
  context.textBaseline = "top";

  const room = WIDTH - MARGIN * 2;
  let size = 150;
  let lines: string[] = [];
  for (; size >= 64; size -= 8) {
    context.font = `800 ${size}px ${family}`;
    lines = signLines((text) => context.measureText(text).width, input.name, room);
    if (lines.length <= 3 && lines.every((line) => context.measureText(line).width <= room)) break;
  }
  const lineHeight = size * 1.02;
  const nameTop = 110 + (460 - lines.length * lineHeight) / 2;
  lines.forEach((line, index) => context.fillText(line, WIDTH / 2, nameTop + index * lineHeight));

  const box = 760;
  const left = (WIDTH - box) / 2;
  const top = 610;
  context.beginPath();
  context.roundRect(left, top, box, box, 44);
  context.fill();
  const pad = 60;
  context.imageSmoothingEnabled = false;
  context.drawImage(input.qr, left + pad, top + pad, box - pad * 2, box - pad * 2);

  context.font = `800 76px ${family}`;
  context.fillText("Pida desde su celular", WIDTH / 2, 1430);
  context.font = `600 40px ${family}`;
  context.fillText(input.url, WIDTH / 2, 1550, room);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("png");
  return new File([blob], "letrero-tlaco.png", { type: "image/png" });
}
