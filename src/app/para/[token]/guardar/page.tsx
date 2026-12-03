import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ParaNotice } from "@/features/growth/components/para/ParaNotice";
import { ParaSaveView } from "@/features/growth/components/para/ParaSaveView";

import { paraMetadata } from "@/features/growth/helpers/paraMetadata";
import { getProspectPage } from "@/features/growth/services/paraPageService";
import { storeSans } from "@/features/sitio/constants/storeFonts";

export const dynamic = "force-dynamic";

type ParaParams = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: ParaParams): Promise<Metadata> {
  return paraMetadata(await getProspectPage((await params).token), "guardar");
}

export default async function ParaSavePage({ params }: ParaParams) {
  const { token } = await params;
  const data = await getProspectPage(token);
  if (!data) notFound();
  return (
    <div className={storeSans.className}>
      {data.registered ? (
        <ParaNotice title="Su tienda ya está guardada" text="Entre con su correo y su contraseña para ver sus pedidos y cambiar sus precios." action={{ href: "/login", label: "Entrar a mi negocio" }} helpUrl={data.helpUrl} />
      ) : (
        <ParaSaveView token={token} data={data} />
      )}
    </div>
  );
}
