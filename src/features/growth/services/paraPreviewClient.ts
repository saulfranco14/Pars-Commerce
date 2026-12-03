const PARA_LINK = /https?:\/\/[^\s]+?\/para\/[A-Za-z0-9_-]+(?:\/[a-z]+)?/;
const OG_IMAGE = /property="og:image" content="([^"]+)"/;
const warmed = new Set<string>();

/**
 * WhatsApp gives up on a slow link preview and sends a bare «tlaco.app». Opening the prospect's page and its
 * share image while the message is on screen leaves both ready when WhatsApp asks. It never counts as a visit:
 * visits come from the page's own beacon, which a fetch does not run.
 */
export function warmParaPreview(message: string): void {
  const link = message.match(PARA_LINK)?.[0];
  if (!link) return;
  const path = new URL(link).pathname;
  if (warmed.has(path)) return;
  warmed.add(path);
  void fetch(path, { credentials: "omit" })
    .then((response) => (response.ok ? response.text() : ""))
    .then((html) => {
      const image = html.match(OG_IMAGE)?.[1]?.replace(/&amp;/g, "&");
      if (image) return fetch(image, { mode: "no-cors", credentials: "omit" });
    })
    .catch(() => warmed.delete(path));
}
