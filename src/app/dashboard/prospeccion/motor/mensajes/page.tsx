"use client";

import { PageHeader } from "@/components/admin/PageHeader";
import { TemplateEditorView } from "@/features/growth/components/admin/TemplateEditorView";

export default function MensajesPage() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader eyebrow="Motor" title="Mensajes" description="Cada mensaje con la página a la que lleva. Abajo editas su texto; guardar crea una versión nueva y nada se borra. Aplica a todo el equipo." />
      <TemplateEditorView />
    </div>
  );
}
