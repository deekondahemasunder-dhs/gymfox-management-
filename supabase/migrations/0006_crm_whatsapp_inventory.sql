-- GYMFOX Phase 6 Migration: Enquiry CRM, WhatsApp Automation & Inventory

CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  source text NOT NULL DEFAULT 'walk_in' CHECK (source IN ('walk_in', 'phone', 'instagram', 'referral', 'marketplace')),
  stage text NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'contacted', 'trial_scheduled', 'negotiation', 'converted', 'lost')),
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  next_follow_up_at timestamptz,
  notes text,
  converted_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_gym_stage ON public.enquiries(gym_id, stage);

CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  template_key text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'transactional' CHECK (category IN ('transactional', 'reminder', 'marketing')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gym_id, template_key)
);

CREATE TRIGGER trg_whatsapp_templates_updated_at
  BEFORE UPDATE ON public.whatsapp_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  recipient_phone text NOT NULL,
  template_key text NOT NULL,
  opt_in_verified boolean NOT NULL DEFAULT false,
  provider_message_id text,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_gym_created ON public.whatsapp_logs(gym_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  sku text NOT NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Supplements',
  cost_price numeric(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  selling_price numeric(12, 2) NOT NULL CHECK (selling_price >= 0),
  stock_qty integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gym_id, branch_id, sku)
);

CREATE INDEX IF NOT EXISTS idx_products_gym_branch ON public.products(gym_id, branch_id);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  movement_type text NOT NULL CHECK (movement_type IN ('sale', 'restock', 'adjustment')),
  delta integer NOT NULL,
  reference_invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable & Force RLS
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries FORCE ROW LEVEL SECURITY;

ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_templates FORCE ROW LEVEL SECURITY;

ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products FORCE ROW LEVEL SECURITY;

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements FORCE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Staff can manage enquiries in accessible branches"
  ON public.enquiries FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

CREATE POLICY "Staff can manage whatsapp templates and logs"
  ON public.whatsapp_templates FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']))
  WITH CHECK (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']));

CREATE POLICY "Staff can view and insert whatsapp logs"
  ON public.whatsapp_logs FOR ALL
  USING (public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff']))
  WITH CHECK (
    opt_in_verified = true
    AND public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
  );

CREATE POLICY "Staff can manage products in accessible branches"
  ON public.products FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );

CREATE POLICY "Staff can manage stock movements in accessible branches"
  ON public.stock_movements FOR ALL
  USING (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  )
  WITH CHECK (
    public.has_gym_role(gym_id, ARRAY['gym_owner', 'branch_manager', 'staff'])
    AND public.can_access_branch(gym_id, branch_id)
  );
