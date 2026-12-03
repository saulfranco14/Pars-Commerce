import type { Metadata } from "next";

import type { ParaProspectData } from "@/features/growth/interfaces/paraAds";
import type { ParaPage } from "@/features/growth/interfaces/paraPages";

const PRIVATE = { index: false, follow: false } as const;

/** The card WhatsApp shows under each link: it names the business and says what opening it does. */
export function paraMetadata(data: ParaProspectData | null, page: ParaPage): Metadata {
  if (!data) return { title: "Para su negocio · Tlaco", robots: PRIVATE };
  const name = data.displayName ?? `su ${data.giroLabel.toLowerCase()}`;
  const who = data.sender ? `${data.sender.firstName}, de Tlaco,` : "Tlaco";
  const copy: Record<ParaPage, { title: string; description: string }> = {
    anuncios: {
      title: `Sus anuncios están listos · ${name}`,
      description: `${who} le hizo 4 anuncios sin costo para su Estado de WhatsApp. Cámbieles el precio y descárguelos.`,
    },
    tienda: {
      title: `Así se ve la tienda de ${name}`,
      description: "Haga un pedido como si fuera su cliente y vea cómo le llega a usted.",
    },
    visita: {
      title: `¿Cuándo pasamos a ${name}?`,
      description: `Elija el día y la hora. En 15 minutos ${data.sender ? `${data.sender.firstName} le deja` : "le dejamos"} su tienda funcionando, sin costo.`,
    },
    guardar: {
      title: `Guarde la tienda de ${name}`,
      description: "Ya está armada. Solo pone su correo y una contraseña; no cuesta y no pide tarjeta.",
    },
  };
  return { ...copy[page], robots: PRIVATE, openGraph: { ...copy[page], siteName: "Tlaco", type: "website" } };
}
