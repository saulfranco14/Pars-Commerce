import { renderParaCard } from "@/features/growth/services/paraCardService";
import { getProspectPage } from "@/features/growth/services/paraPageService";

export const runtime = "nodejs";
export const alt = "Su tienda, armada por Tlaco";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ParaStoreImage({ params }: { params: Promise<{ token: string }> }) {
  return renderParaCard(await getProspectPage((await params).token), "tienda");
}
