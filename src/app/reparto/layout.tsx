import { notFound, redirect } from "next/navigation";

import { COURIER_PATH } from "@/features/domicilio/constants/routes";
import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { PRIVATE_PAGE_METADATA } from "@/lib/seo/privatePage";
import { createClient } from "@/lib/supabase/server";

import type { Metadata } from "next";

export const metadata: Metadata = { ...PRIVATE_PAGE_METADATA, title: "Reparto" };

/** Only signed-in people reach the courier app; the API decides whether they deliver. */
export default async function RepartoLayout({ children }: { children: React.ReactNode }) {
  if (!isDeliveryEnabled()) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(COURIER_PATH)}`);
  return children;
}
