import { notFound } from "next/navigation";

import { TrackingView } from "@/features/domicilio/components/seguimiento/TrackingView";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tu pedido" };

export default async function PedidoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) notFound();
  return <TrackingView token={token} />;
}
