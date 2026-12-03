import { renderParaCard } from "@/features/growth/services/paraCardService";
import { getProspectPage } from "@/features/growth/services/paraPageService";

export const runtime = "nodejs";
export const alt = "Guarde su tienda en Tlaco";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ParaSaveImage({ params }: { params: Promise<{ token: string }> }) {
  return renderParaCard(await getProspectPage((await params).token), "guardar");
}
