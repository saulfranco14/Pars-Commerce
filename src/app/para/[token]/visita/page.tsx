import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";

import { ParaNotice } from "@/features/growth/components/para/ParaNotice";
import { ParaVisitView } from "@/features/growth/components/para/ParaVisitView";

import { PARA_PAGE_PATH } from "@/features/growth/constants/paraPages";
import { paraMetadata } from "@/features/growth/helpers/paraMetadata";
import { growthDb } from "@/features/growth/services/growthDb";
import { getProspectPage } from "@/features/growth/services/paraPageService";
import { loadVisitPage } from "@/features/growth/services/paraVisitService";
import { storeSans } from "@/features/sitio/constants/storeFonts";

export const dynamic = "force-dynamic";

type ParaParams = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: ParaParams): Promise<Metadata> {
  return paraMetadata(await getProspectPage((await params).token), "visita");
}

export default async function ParaVisitPage({ params }: ParaParams) {
  const { token } = await params;
  const data = await getProspectPage(token);
  if (!data) notFound();
  const visit = await loadVisitPage(growthDb(createAdminClient()), token);
  if (!visit.ok && visit.error.code === "not_found") notFound();
  const notHere = !data.visits && !data.registered;
  return (
    <div className={storeSans.className}>
      {visit.ok ? (
        <ParaVisitView token={token} data={data} visit={visit.data} />
      ) : (
        <ParaNotice
          title={data.registered ? "Su tienda ya está guardada" : notHere ? "Todavía no llegamos a su zona" : "Por ahora no podemos agendar"}
          text={data.registered ? "Si quiere que le ayudemos con algo, escríbanos por WhatsApp." : "Puede probar su tienda y guardarla desde su celular, sin que nadie vaya."}
          action={data.registered ? { href: "/login", label: "Entrar a mi negocio" } : { href: `/para/${encodeURIComponent(token)}${PARA_PAGE_PATH.tienda}`, label: "Ver mi tienda" }}
          helpUrl={data.helpUrl}
        />
      )}
    </div>
  );
}
