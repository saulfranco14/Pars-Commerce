import { ListChecks, MapPin, PackageCheck } from "lucide-react";

import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { ZoneDirectory } from "@/features/domicilio/components/vecino/ZoneDirectory";

import { neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { DOMICILIO_PATH } from "@/features/domicilio/constants/routes";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { listZones } from "@/features/domicilio/services/neighborhoodService";

export const revalidate = 300;

export const metadata = neighborMetadata({
  title: "Mandado a domicilio de los negocios de tu colonia",
  description: "Junta en una lista lo de la pollería, la tortillería y la tienda de siempre. Te lo llevamos en un solo viaje, al precio del mostrador.",
  path: DOMICILIO_PATH,
  index: true,
});

const STEPS = [
  { icon: MapPin, title: "Elige tu colonia", text: "Ves sólo los negocios que están cerca de ti." },
  { icon: ListChecks, title: "Arma tu lista", text: "Hasta 6 negocios: el pollo por kilo, $20 de tortilla, lo de la tienda." },
  { icon: PackageCheck, title: "Te lo llevamos", text: "En un solo viaje, al precio de cada mostrador. Envío $0 por lanzamiento." },
];

export default async function DomicilioPage() {
  const zones = await listZones();
  return (
    <>
      <NeighborHeader title="A domicilio" />
      <main className={`${neighborPage} grid max-w-3xl gap-8 pb-16 pt-6`}>
        <div className="grid gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Tu mandado, de los negocios de tu colonia</h1>
          <p className="text-base text-muted-foreground">Junta en una lista lo que necesitas de la pollería, la tortillería y la tienda de siempre. Te lo llevamos en un solo viaje.</p>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.title} className={`${neighborCard} grid gap-1.5 p-4`}>
              <step.icon className="h-5 w-5 text-accent" aria-hidden />
              <p className="text-base font-bold text-foreground">{step.title}</p>
              <p className="text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <ZoneDirectory zones={zones} />
      </main>
    </>
  );
}
