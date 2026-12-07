/** The catalog's grey placeholder is not a photo of anything: treat it as none. */
export function realPhoto(url: string | null | undefined): string | null {
  if (!url || url.endsWith("starter-product.svg")) return null;
  return url;
}

/** next/image only optimizes our own files and the production storage host. */
export function canOptimize(url: string): boolean {
  return url.startsWith("/") || /^https:\/\/[a-z0-9-]+\.supabase\.co\//.test(url);
}

/** A photo the business took ranks above a catalog one. */
export function isOwnPhoto(url: string): boolean {
  return !url.startsWith("/");
}
