"use client";

import { useState } from "react";

import { createAccount } from "@/features/auth/services/signupClient";
import { sendParaEvent } from "@/features/growth/services/paraClient";
import { deriveSlug } from "@/features/onboarding/helpers/deriveSlug";
import { resolveUserError } from "@/lib/errors/resolveUserError";
import { createClient } from "@/lib/supabase/client";
import { create as createTenant } from "@/services/tenantsService";

import type { RegistrationIntent } from "@/features/auth/registrationIntent";
import type { ParaProspectData, ParaSignupValues, SavedStore } from "@/features/growth/interfaces/paraAds";

/**
 * One step: account → session → business with the prospect's giro and catalog.
 * The token travels in the intent, so the registration is credited to whoever works the prospect and the store
 * keeps the color and the price they chose.
 */
export function useParaSignup(token: string, prefill: ParaProspectData["prefill"]) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<SavedStore | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(values: ParaSignupValues) {
    setSaving(true);
    setError(null);
    sendParaEvent(token, "signup_started");
    const name = values.businessName.trim();
    const intent: RegistrationIntent = {
      entryProduct: "studio",
      studioAction: "home",
      entryOrigin: "prospecto",
      plan: "free",
      giro: prefill.businessType,
      catalogKey: prefill.catalogKey ?? undefined,
      businessName: name,
      phone: values.phone,
      prospectToken: token,
    };
    try {
      const email = values.email.trim();
      await createAccount(email, values.password, intent);
      const supabase = createClient();
      // A previous account's stale session fails its refresh and would wipe the new one mid-signup.
      await supabase.auth.signOut({ scope: "local" });
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: values.password });
      if (signInError) throw signInError;
      const tenant = (await createTenant({
        name,
        slug: deriveSlug(name),
        business_type: prefill.businessType,
        catalog_template_key: prefill.catalogKey ?? undefined,
        registration_intent: intent,
      })) as { id: string; slug: string; site_slug?: string | null };
      setSaved({ tenantId: tenant.id, slug: tenant.slug, name, storeUrl: `${window.location.host.replace(/^www\./, "")}/sitio/${tenant.site_slug ?? tenant.slug}` });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(resolveUserError(err, "supabase"));
    } finally {
      setSaving(false);
    }
  }

  return { submit, saving, saved, error, clearError: () => setError(null) };
}
