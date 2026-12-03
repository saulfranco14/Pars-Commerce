
/** The flyer QR carries the first 8 hex of the member's id: enough to credit the scan, and it names nobody. */
export const FLYER_CODE_LENGTH = 8;


export function flyerCode(userId: string): string {
  return userId.replace(/-/g, "").slice(0, FLYER_CODE_LENGTH).toLowerCase();
}

export function parseFlyerCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toLowerCase();
  return /^[0-9a-f]{8}$/.test(code) ? code : null;
}

