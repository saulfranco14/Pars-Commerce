import { useCallback, useEffect, useMemo, useState } from "react";
import useSWR from "swr";

import { validateTemplate } from "@/features/growth/helpers/validateTemplate";
import { PARA_PAGE_LABEL } from "@/features/growth/constants/paraPages";
import { TEMPLATE_STEPS } from "@/features/growth/constants/templateVariables";
import { previewTemplate, saveTemplate, setTemplatePage, setTemplateStatus, templatesKey } from "@/features/growth/services/growthClient";
import { swrFetcher } from "@/lib/swrFetcher";

import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { GrowthTemplate, TemplateChannel, TemplatePreview, TemplateStep, TemplateVariant } from "@/features/growth/interfaces/template";

interface Selection {
  channel: TemplateChannel;
  giro: string;
  step: TemplateStep;
  variant: TemplateVariant;
}

const sameSlot = (template: GrowthTemplate, selection: Selection) =>
  template.channel === selection.channel && (template.giro ?? "") === selection.giro && template.step === selection.step && template.variant === selection.variant;

const VARIANTS: TemplateVariant[] = ["A", "B", "C"];

/** The variant that is really being sent in a slot, so the editor never opens on an empty one. */
function liveVariant(templates: GrowthTemplate[], selection: Selection): TemplateVariant {
  const live = VARIANTS.filter((variant) => templates.some((template) => sameSlot(template, { ...selection, variant }) && template.status === "active"));
  return live.includes(selection.variant) ? selection.variant : live[0] ?? selection.variant;
}

export function useTemplateEditor() {
  const { data, error, isLoading, mutate } = useSWR<GrowthTemplate[]>(templatesKey, swrFetcher);
  const [selection, setSelection] = useState<Selection>({ channel: "whatsapp", giro: "", step: "m1", variant: "A" });
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const clearNotice = useCallback(() => setNotice(null), []);

  const templates = useMemo(() => data ?? [], [data]);
  const versions = useMemo(() => templates.filter((template) => sameSlot(template, selection)), [templates, selection]);
  const live = versions.find((template) => template.status !== "archived") ?? null;
  // A giro without its own version inherits the generic one.
  const inherited = !live && selection.giro
    ? templates.find((template) => sameSlot(template, { ...selection, giro: "" }) && template.status !== "archived") ?? null
    : null;
  const source = live ?? inherited;

  useEffect(() => {
    setSubject(source?.subject ?? "");
    setBody(source?.body ?? "");
    setPreview(null);
  }, [source?.id, source?.subject, source?.body]);

  useEffect(() => {
    if (templates.length) setSelection((current) => ({ ...current, variant: liveVariant(templates, current) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the messages first arrive; later changes keep what is open.
  }, [templates.length > 0]);

  const draft = { ...selection, giro: selection.giro || null, subject: selection.channel === "email" ? subject : null, body, page: source?.page ?? null };
  const errors = body ? validateTemplate(draft) : [];
  const dirty = body !== (source?.body ?? "") || (selection.channel === "email" && subject !== (source?.subject ?? ""));

  function select(patch: Partial<Selection>) {
    setSelection((current) => {
      const next = { ...current, ...patch };
      if (patch.channel && !TEMPLATE_STEPS[patch.channel].some((step) => step.value === next.step)) next.step = TEMPLATE_STEPS[patch.channel][0].value;
      return patch.variant ? next : { ...next, variant: liveVariant(templates, next) };
    });
  }

  function insertVariable(key: string) {
    setBody((current) => `${current}${current.endsWith(" ") || !current ? "" : " "}{${key}}`);
  }

  async function runPreview() {
    try {
      setPreview(await previewTemplate(draft));
    } catch (err) {
      setNotice({ tone: "error", message: err instanceof Error ? err.message : "No pudimos generar la vista previa." });
    }
  }

  async function save() {
    if (errors.length) return;
    setBusy(true);
    try {
      const saved = await saveTemplate(draft);
      setNotice({ tone: "success", message: `Guardado como versión ${saved.version}. Aplica a lo que salga desde ahora.` });
      await mutate();
    } catch (err) {
      setNotice({ tone: "error", message: err instanceof Error ? err.message : "No pudimos guardar el mensaje." });
    } finally {
      setBusy(false);
    }
  }

  async function changePage(ids: string[], page: ParaPage) {
    setBusy(true);
    try {
      await Promise.all(ids.map((id) => setTemplatePage(id, page)));
      setNotice({ tone: "success", message: `Listo: ese mensaje ya lleva a «${PARA_PAGE_LABEL[page]}». Revisa que su texto hable de esa página.` });
      await mutate();
    } catch (err) {
      setNotice({ tone: "error", message: err instanceof Error ? err.message : "No pudimos cambiar la página." });
    } finally {
      setBusy(false);
    }
  }

  async function toggleLive() {
    if (!live) return;
    setBusy(true);
    try {
      await setTemplateStatus(live.id, live.status === "active" ? "paused" : "active");
      setNotice({ tone: "success", message: live.status === "active" ? "Variante pausada." : "Variante activa." });
      await mutate();
    } catch (err) {
      setNotice({ tone: "error", message: err instanceof Error ? err.message : "No pudimos cambiar el estado." });
    } finally {
      setBusy(false);
    }
  }

  return {
    templates, changePage, error, isLoading, selection, select, subject, setSubject, body, setBody, insertVariable,
    versions, live, inherited, errors, dirty, preview, runPreview, save, toggleLive, busy, notice, clearNotice,
  };
}
