import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ParaStoreView } from "@/features/growth/components/para/ParaStoreView";

import { paraMetadata } from "@/features/growth/helpers/paraMetadata";
import { getProspectPage } from "@/features/growth/services/paraPageService";
import { storeSans } from "@/features/sitio/constants/storeFonts";

export const dynamic = "force-dynamic";

type ParaParams = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: ParaParams): Promise<Metadata> {
  return paraMetadata(await getProspectPage((await params).token), "tienda");
}

export default async function ParaStorePage({ params }: ParaParams) {
  const { token } = await params;
  const data = await getProspectPage(token);
  if (!data) notFound();
  return <div className={storeSans.className}><ParaStoreView token={token} data={data} /></div>;
}
