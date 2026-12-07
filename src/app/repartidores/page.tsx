import { notFound } from "next/navigation";

import { CourierJoinView } from "@/features/domicilio/components/repartidores/CourierJoinView";

import { COURIER_JOIN_PATH } from "@/features/domicilio/constants/routes";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { applicationZones } from "@/features/domicilio/services/courierApplicationService";
import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { createAdminClient } from "@/lib/supabase/admin";

export const revalidate = 3600;

export const metadata = neighborMetadata({
  title: "Trabajo de repartidor en Chimalhuacán y Neza",
  description: "Entrega cerca de tu casa, a pie, en bici, en moto o en auto. Tú eliges horarios y colonias. Únete a la lista de Tlaco.",
  path: COURIER_JOIN_PATH,
  index: true,
});

export default async function RepartidoresPage() {
  if (!isDeliveryEnabled()) notFound();
  const zones = await applicationZones(createAdminClient());
  return (
    <div className="min-h-dvh bg-background">
      <CourierJoinView zones={zones} />
    </div>
  );
}
