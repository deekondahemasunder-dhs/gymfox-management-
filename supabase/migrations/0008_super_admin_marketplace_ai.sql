-- GYMFOX Phase 8 Migration: MERU Super Admin SaaS Subscriptions & Gym Discovery Marketplace

CREATE TABLE IF NOT EXISTS public.saas_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL UNIQUE REFERENCES public.gyms(id) ON DELETE CASCADE,
  plan_tier text NOT NULL DEFAULT 'starter' CHECK (plan_tier IN ('starter', 'growth', 'enterprise')),
  status text NOT NULL DEFAULT 'trial' CHECK (status IN ('active', 'trial', 'past_due', 'suspended')),
  current_period_end timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  quotas jsonb NOT NULL DEFAULT '{"max_branches": 1, "max_members": 250}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_saas_subscriptions_updated_at
  BEFORE UPDATE ON public.saas_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.marketplace_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL UNIQUE REFERENCES public.gyms(id) ON DELETE CASCADE,
  is_published boolean NOT NULL DEFAULT false,
  headline text NOT NULL,
  description text NOT NULL DEFAULT '',
  city text NOT NULL,
  area text NOT NULL DEFAULT '',
  amenities text[] NOT NULL DEFAULT '{}'::text[],
  gallery_paths text[] NOT NULL DEFAULT '{}'::text[],
  starting_price numeric(12, 2) NOT NULL DEFAULT 0 CHECK (starting_price >= 0),
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_city_pub
  ON public.marketplace_listings(city, is_published);

CREATE TRIGGER trg_marketplace_listings_updated_at
  BEFORE UPDATE ON public.marketplace_listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.saas_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saas_subscriptions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_listings FORCE ROW LEVEL SECURITY;

-- SaaS Subscriptions Policies
CREATE POLICY "Owners and super admin can view saas subscriptions"
  ON public.saas_subscriptions FOR SELECT
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Only MERU super admin can manage saas subscriptions"
  ON public.saas_subscriptions FOR ALL
  USING (public.is_meru_super_admin())
  WITH CHECK (public.is_meru_super_admin());

-- Marketplace Policies
CREATE POLICY "Public can view published listings of active gyms"
  ON public.marketplace_listings FOR SELECT
  USING (
    (
      is_published = true
      AND EXISTS (
        SELECT 1 FROM public.gyms g
        WHERE g.id = gym_id AND g.status IN ('active', 'trial')
      )
    )
    OR public.has_gym_role(gym_id, ARRAY['gym_owner'])
    OR public.is_meru_super_admin()
  );

CREATE POLICY "Gym owners can manage their marketplace listing"
  ON public.marketplace_listings FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner']));

-- Safe public trial enquiry routing RPC
CREATE OR REPLACE FUNCTION public.submit_marketplace_trial_enquiry(
  p_gym_id uuid,
  p_full_name text,
  p_phone text,
  p_email text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_branch_id uuid;
  v_enquiry_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.marketplace_listings
    WHERE gym_id = p_gym_id AND is_published = true
  ) THEN
    RAISE EXCEPTION 'Gym is not published on marketplace';
  END IF;

  SELECT id INTO v_branch_id
  FROM public.branches
  WHERE gym_id = p_gym_id AND status = 'active'
  ORDER BY is_default DESC, created_at ASC
  LIMIT 1;

  IF v_branch_id IS NULL THEN
    RAISE EXCEPTION 'No active branch available';
  END IF;

  INSERT INTO public.enquiries (gym_id, branch_id, full_name, phone, email, source, stage, notes)
  VALUES (p_gym_id, v_branch_id, p_full_name, p_phone, p_email, 'marketplace', 'new', p_notes)
  RETURNING id INTO v_enquiry_id;

  RETURN v_enquiry_id;
END;
$$;
