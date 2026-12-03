import { renderParaCard } from "@/features/growth/services/paraCardService";
import { getProspectPage } from "@/features/growth/services/paraPageService";

export const runtime = "nodejs";
export const alt = "Elija cuándo lo visita Tlaco";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ParaVisitImage({ params }: { params: Promise<{ token: string }> }) {
  return renderParaCard(await getProspectPage((await params).token), "visita");
}
