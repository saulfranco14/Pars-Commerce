"use client";

import { useState } from "react";
import { MessageCircle, Pencil, RefreshCw, RotateCcw, Sparkles } from "lucide-react";

import { useGiftAdsVisible } from "@/features/growth/hooks/useGiftAdsVisible";
import { useWhatsappDraft } from "@/features/growth/hooks/useWhatsappDraft";
import { adminActionButtonAi, adminActionButtonPrimary, adminActionButtonSecondary, adminActionButtonText } from "@/components/admin/actionButtonClasses";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { AiWritingState } from "@/features/growth/components/admin/AiWritingState";
import { LeadActionBar } from "@/features/growth/components/admin/LeadActionBar";
import { PagePicker } from "@/features/growth/components/admin/PagePicker";
import { AdImagesStrip } from "@/features/growth/components/ads/AdImagesStrip";

import { sameTabOnPhones } from "@/features/growth/helpers/openWhatsapp";
import { PAGE_STEP } from "@/features/growth/constants/paraPages";
import { TEMPLATE_STEPS, WHATSAPP_MAX_CHARS } from "@/features/growth/constants/templateVariables";
import { leadAdImageUrl, nextLeadAdBackground } from "@/features/growth/services/adsClient";

import type { LeadMessageProps } from "@/features/growth/interfaces/leadActions";
import type { WhatsappStep } from "@/features/growth/interfaces/whatsapp";

const STEPS = TEMPLATE_STEPS.whatsapp;
// The «mandar…» ones are chosen by picking the page, not from the list of messages.
const PAGE_STEPS = new Set<string>(Object.values(PAGE_STEP));
const stepLabel = (step: WhatsappStep | null) => STEPS.find((option) => option.value === step)?.label ?? "Mensaje sugerido";
const fieldClass = "input-form w-full rounded-xl border border-border bg-surface-raised px-3 text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

/** The page its link opens and the WhatsApp written for it; sending opens WhatsApp and counts it as sent right away. */
export function LeadMessage({ leadId, busy, shortcuts, onOpenActions, onOutcome }: LeadMessageProps) {
  const composer = useWhatsappDraft(leadId);
  const { draft } = composer;
  const showAds = useGiftAdsVisible(draft?.page);
  const [editing, setEditing] = useState(false);
  const writing = composer.aiBusy && !composer.aiWritten;
  const variants = draft?.variants ?? [];
  const nextVariant = draft && variants.length > 1 ? variants[(variants.indexOf(draft.variant) + 1) % variants.length] : null;
  const label = composer.aiWritten ? "Escrito con IA · revísalo" : composer.edited ? "Editado por ti" : stepLabel(draft?.textStep ?? null);

  function sendLink(className: string) {
    if (!composer.waLink) return null;
    return (
      <a
        href={composer.waLink}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={busy || composer.aiBusy}
        onClick={(event) => {
          if (composer.aiBusy) {
            event.preventDefault();
            return;
          }
          void onOutcome("whatsapp_sent", composer.sent());
          sameTabOnPhones(event);
        }}
        className={`${adminActionButtonPrimary} ${className} ${composer.aiBusy ? "pointer-events-none opacity-60" : ""}`}
      >
        <MessageCircle className="h-5 w-5" aria-hidden />Enviar
      </a>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      {draft ? <PagePicker options={draft.pages} value={draft.page} disabled={composer.loading || composer.aiBusy} onChange={(page) => { setEditing(false); void composer.selectPage(page); }} /> : null}
      <p className="min-w-0 truncate text-[13px] font-semibold text-muted-foreground">{label}</p>

      {draft?.suggestion.wait ? <Notification tone="warning" message={draft.suggestion.reason} /> : null}
      {composer.error ? <Notification tone="error" message={composer.error} /> : null}
      {composer.loading && !draft ? <LoadingBlock message="Armando el mensaje…" variant="skeleton" /> : null}

      {writing ? <AiWritingState /> : draft ? (
        editing ? (
          <div className="grid gap-2">
            <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
              Qué mensaje mandar
              <select value={draft.step} disabled={composer.loading} onChange={(event) => composer.selectStep(event.target.value as WhatsappStep)} className={`${fieldClass} min-h-11 text-sm font-normal`}>
                {STEPS.filter((option) => !PAGE_STEPS.has(option.value)).map((option) => (
                  <option key={option.value} value={option.value}>{option.label}{option.value === draft.suggestion.step ? " (sugerido)" : ""}</option>
                ))}
              </select>
            </label>
            <textarea
              aria-label="Mensaje"
              value={composer.text}
              onChange={(event) => composer.setText(event.target.value)}
              rows={9}
              maxLength={WHATSAPP_MAX_CHARS}
              autoFocus
              disabled={composer.loading || composer.aiBusy}
              className={`${fieldClass} min-h-48 resize-y py-2.5 text-sm leading-relaxed`}
            />
          </div>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className="w-full cursor-text rounded-xl border border-border-soft bg-surface-raised p-3 text-left text-sm leading-relaxed text-foreground hover:border-accent/40" title="Toca para editar">
            <span className="block whitespace-pre-wrap wrap-anywhere">{composer.text}</span>
          </button>
        )
      ) : null}

      {draft ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={composer.aiBusy} onClick={() => setEditing((value) => !value)} className={`${adminActionButtonSecondary} px-2!`}>
            <Pencil className="h-4 w-4" aria-hidden />{editing ? "Listo" : "Editar"}
          </button>
          <button
            type="button"
            disabled={composer.aiBusy || composer.loading}
            onClick={() => { setEditing(false); void composer.writeWithAi(); }}
            title="La IA escribe otro mensaje para esa página"
            className={`${adminActionButtonAi} px-2! ${composer.aiBusy ? "ai-busy" : ""}`}
          >
            <Sparkles className={`h-4 w-4 ${composer.aiBusy ? "motion-safe:animate-spin" : ""}`} aria-hidden />
            {composer.aiBusy ? "Escribiendo…" : "Reescribir"}
          </button>
          {nextVariant ? (
            <button type="button" disabled={composer.loading || composer.aiBusy} onClick={() => { setEditing(false); void composer.selectVariant(nextVariant); }} className={adminActionButtonText}>
              <RefreshCw className="h-4 w-4" aria-hidden />Otro
            </button>
          ) : null}
          {composer.edited && !composer.aiBusy ? (
            <button type="button" onClick={composer.resetText} className={adminActionButtonText}>
              <RotateCcw className="h-4 w-4" aria-hidden />Restaurar
            </button>
          ) : null}
        </div>
      ) : null}

      {draft && showAds ? <AdImagesStrip urlFor={(kind, version) => leadAdImageUrl(leadId, kind, version)} onNext={() => nextLeadAdBackground(leadId)} /> : null}

      <div className="hidden md:grid">{sendLink("min-h-13 w-full text-base")}</div>
      {shortcuts}
      <LeadActionBar onOpenActions={onOpenActions}>{sendLink("min-h-12 w-full")}</LeadActionBar>
    </div>
  );
}
