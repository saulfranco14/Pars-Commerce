/** The real message of a Mercado Pago SDK error: the SDK hides it in `cause`. */
export function extractMercadoPagoError(err: unknown): string | null {
  if (!err) return null;
  if (typeof err === "string") return err;
  if (err instanceof Error) {
    const cause = (err as { cause?: unknown }).cause;
    if (cause && typeof cause === "object") {
      const message = (cause as { message?: string }).message ?? (cause as { error?: string }).error;
      if (message) return message;
    }
    return err.message;
  }
  return null;
}
