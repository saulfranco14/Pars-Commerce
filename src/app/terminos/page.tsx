import type { Metadata } from "next";

import { LegalNav } from "@/features/legal/components/LegalNav";
import { LegalDocument } from "@/features/legal/components/LegalDocument";

import { TERMS } from "@/features/legal/constants/terms";

export const metadata: Metadata = {
  title: "Términos de servicio",
  description: "Las reglas de uso de la plataforma Tlaco.",
  alternates: { canonical: "/terminos" },
};

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-background">
      <LegalNav />
      <main>
        <LegalDocument doc={TERMS} />
      </main>
    </div>
  );
}
