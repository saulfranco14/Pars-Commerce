const DEVICE_ID = /^[A-Za-z0-9._-]{8,100}$/;

/** The neighbor's list lives in its own carts, apart from the same device's /sitio cart. */
export function listOwner(fingerprint: string | null | undefined): string | null {
  const id = fingerprint?.trim();
  return id && DEVICE_ID.test(id) ? `mandado:${id}` : null;
}
