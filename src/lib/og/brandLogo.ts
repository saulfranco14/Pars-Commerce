import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";

/** public/tlaco-logo.png is 1200×447. */
export const BRAND_LOGO_RATIO = 1200 / 447;

/** The full Tlaco wordmark as a data URI, so share images never draw a stand-in of the logo. */
export const brandLogoDataUri = cache(async (): Promise<string> => {
  const file = await readFile(join(process.cwd(), "public/tlaco-logo.png"));
  return `data:image/png;base64,${file.toString("base64")}`;
});
