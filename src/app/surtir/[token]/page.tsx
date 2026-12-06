import { notFound } from "next/navigation";

import { SupplyScreen } from "@/features/domicilio/components/surtir/SupplyScreen";

export default async function SurtirPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) notFound();
  return <SupplyScreen token={token} />;
}
