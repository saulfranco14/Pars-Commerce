-- provision_assisted_tenant returns a column named tenant_id, so the bare tenant_id in its
-- tenant_memberships update was ambiguous and every assisted sign-up failed. Same function, qualified.
CREATE OR REPLACE FUNCTION public.provision_assisted_tenant(
  p_provisioning_key uuid,
  p_owner_user_id uuid,
  p_owner_email text,
  p_owner_phone text,
  p_owner_name text,
  p_name text,
  p_slug text,
  p_business_type text,
  p_catalog_template_key text,
  p_site_template_id uuid,
  p_billing_mode text,
  p_actor_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS TABLE(onboarding_id uuid, tenant_id uuid, tenant_slug text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_onboarding public.assisted_onboardings%ROWTYPE;
  v_created record;
BEGIN
  SELECT * INTO v_onboarding FROM public.assisted_onboardings WHERE provisioning_key = p_provisioning_key FOR UPDATE;
  IF FOUND AND v_onboarding.tenant_id IS NOT NULL THEN
    RETURN QUERY SELECT v_onboarding.id, v_onboarding.tenant_id, (SELECT slug FROM public.tenants WHERE id = v_onboarding.tenant_id);
    RETURN;
  END IF;

  IF NOT FOUND THEN
    INSERT INTO public.assisted_onboardings(provisioning_key, owner_user_id, owner_email, owner_phone, owner_name, catalog_template_key, billing_mode, status, assigned_to, notes)
    VALUES (p_provisioning_key, p_owner_user_id, lower(btrim(p_owner_email)), NULLIF(btrim(p_owner_phone), ''), NULLIF(btrim(p_owner_name), ''), p_catalog_template_key, p_billing_mode, 'provisioning', p_actor_id, NULLIF(btrim(p_notes), ''))
    RETURNING * INTO v_onboarding;
  END IF;

  SELECT * INTO v_created FROM public.create_tenant_with_catalog(
    p_owner_user_id, p_name, p_slug, p_business_type, NULLIF(p_catalog_template_key, ''), p_site_template_id, false, NULL
  );

  UPDATE public.tenants
  SET public_store_enabled = false,
      accepting_orders = false,
      merchant_payments_v2_enabled = false,
      settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object('assisted_onboarding', true),
      updated_at = now()
  WHERE id = v_created.id;

  UPDATE public.tenant_memberships
  SET status = 'invited', accepted_at = NULL, invited_at = now(), invitation_expires_at = now() + interval '7 days', updated_at = now()
  WHERE tenant_memberships.tenant_id = v_created.id AND tenant_memberships.user_id = p_owner_user_id;

  UPDATE public.assisted_onboardings
  SET tenant_id = v_created.id, owner_user_id = p_owner_user_id, status = 'invited', invitation_sent_at = now(), updated_at = now()
  WHERE id = v_onboarding.id;
  INSERT INTO public.assisted_onboarding_events(onboarding_id, actor_id, event_type, metadata)
  VALUES (v_onboarding.id, p_actor_id, 'business_provisioned', jsonb_build_object('tenant_id', v_created.id));
  RETURN QUERY SELECT v_onboarding.id, v_created.id, (SELECT slug FROM public.tenants WHERE id = v_created.id);
END $$;
