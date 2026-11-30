import type { Metadata } from "next";

/** Pages reached by a private link or mid-purchase: never in search results. */
export const PRIVATE_PAGE_METADATA: Metadata = {
  robots: { index: false, follow: false },
};

/** A layout that adds nothing visual; it exists to carry metadata for client pages. */
export function PassThroughLayout({ children }: { children: React.ReactNode }) {
  return children;
}
