-- Campus Marketplace Stripe Connect Schema & Atomic RPCs.
-- Idempotent, additive-only migration: safe to re-run.
-- Does NOT modify Test 1/2/3 tables or alter existing 001 marketplace tables.

CREATE TABLE IF NOT EXISTS public.seller_stripe_accounts (
  seller_email text PRIMARY KEY,
  stripe_account_id text NOT NULL UNIQUE,
  charges_enabled boolean NOT NULL DEFAULT false,
  payouts_enabled boolean NOT NULL DEFAULT false,
  details_submitted boolean NOT NULL DEFAULT false,
  onboarding_complete boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_stripe_accounts_email_check CHECK (
    char_length(seller_email) <= 254
    AND seller_email = lower(seller_email)
    AND seller_email !~ '[[:space:]]'
    AND seller_email ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'
  ),
  CONSTRAINT seller_stripe_accounts_id_check CHECK (
    stripe_account_id ~ '^acct_[A-Za-z0-9]+$'
  )
);

CREATE INDEX IF NOT EXISTS idx_seller_stripe_accounts_ready
  ON public.seller_stripe_accounts (seller_email)
  WHERE charges_enabled = true AND onboarding_complete = true;

ALTER TABLE public.seller_stripe_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.seller_stripe_accounts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.seller_stripe_accounts TO service_role;

-- Zero policies on public.seller_stripe_accounts for anon/authenticated:
-- stripe_account_id is strictly unreadable via PostgREST.

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  stripe_checkout_session_id text NOT NULL UNIQUE,
  stripe_payment_intent_id text,
  stripe_account_id text NOT NULL,
  listing_title text NOT NULL,
  listing_image_url text NOT NULL DEFAULT '',
  seller_email text NOT NULL,
  buyer_email text NOT NULL DEFAULT '',
  buyer_name text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'usd',
  amount_cents integer NOT NULL,
  platform_fee_cents integer NOT NULL,
  seller_payout_cents integer NOT NULL,
  status text NOT NULL DEFAULT 'paid',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_session_id_check CHECK (
    stripe_checkout_session_id ~ '^cs_(test|live)_[A-Za-z0-9_]+$'
  ),
  CONSTRAINT orders_stripe_account_id_check CHECK (
    stripe_account_id ~ '^acct_[A-Za-z0-9]+$'
  ),
  CONSTRAINT orders_currency_check CHECK (
    currency ~ '^[a-z]{3}$'
  ),
  CONSTRAINT orders_amount_cents_check CHECK (
    amount_cents >= 50
  ),
  CONSTRAINT orders_platform_fee_cents_check CHECK (
    platform_fee_cents >= 0 AND platform_fee_cents < amount_cents
  ),
  CONSTRAINT orders_seller_payout_cents_check CHECK (
    seller_payout_cents > 0 AND seller_payout_cents = amount_cents - platform_fee_cents
  ),
  CONSTRAINT orders_status_check CHECK (
    status IN ('paid', 'refunded')
  )
);

CREATE INDEX IF NOT EXISTS idx_orders_listing_id
  ON public.orders (listing_id);

CREATE INDEX IF NOT EXISTS idx_orders_seller_email_created_at
  ON public.orders (lower(seller_email), created_at DESC);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.orders TO service_role;

-- Zero policies on public.orders for anon/authenticated:
-- orders are accessed exclusively via authenticated/validated server API routes.

-- RPC 1: Upsert a seller's Stripe Connect account status (service_role only)
CREATE OR REPLACE FUNCTION public.upsert_seller_stripe_account(
  p_seller_email text,
  p_stripe_account_id text,
  p_charges_enabled boolean,
  p_payouts_enabled boolean,
  p_details_submitted boolean
)
RETURNS public.seller_stripe_accounts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(regexp_replace(coalesce(p_seller_email, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'));
  v_account_id text := regexp_replace(coalesce(p_stripe_account_id, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_charges boolean := coalesce(p_charges_enabled, false);
  v_payouts boolean := coalesce(p_payouts_enabled, false);
  v_details boolean := coalesce(p_details_submitted, false);
  v_complete boolean := v_charges AND v_details;
  v_row public.seller_stripe_accounts;
BEGIN
  IF char_length(v_email) = 0
     OR char_length(v_email) > 254
     OR v_email ~ '[[:space:]]'
     OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RAISE EXCEPTION 'Enter a valid seller email address' USING ERRCODE = '22023';
  END IF;

  IF v_account_id !~ '^acct_[A-Za-z0-9]+$' THEN
    RAISE EXCEPTION 'Invalid Stripe connected account identifier' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.seller_stripe_accounts (
    seller_email,
    stripe_account_id,
    charges_enabled,
    payouts_enabled,
    details_submitted,
    onboarding_complete,
    created_at,
    updated_at
  )
  VALUES (
    v_email,
    v_account_id,
    v_charges,
    v_payouts,
    v_details,
    v_complete,
    now(),
    now()
  )
  ON CONFLICT (seller_email) DO UPDATE
    SET stripe_account_id = EXCLUDED.stripe_account_id,
        charges_enabled = EXCLUDED.charges_enabled,
        payouts_enabled = EXCLUDED.payouts_enabled,
        details_submitted = EXCLUDED.details_submitted,
        onboarding_complete = EXCLUDED.onboarding_complete,
        updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_seller_stripe_account(text, text, boolean, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_seller_stripe_account(text, text, boolean, boolean, boolean) TO service_role;

-- RPC 2: Sync a connected Stripe account status by stripe_account_id (service_role only)
CREATE OR REPLACE FUNCTION public.sync_stripe_account_by_id(
  p_stripe_account_id text,
  p_charges_enabled boolean,
  p_payouts_enabled boolean,
  p_details_submitted boolean
)
RETURNS SETOF public.seller_stripe_accounts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id text := regexp_replace(coalesce(p_stripe_account_id, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_charges boolean := coalesce(p_charges_enabled, false);
  v_payouts boolean := coalesce(p_payouts_enabled, false);
  v_details boolean := coalesce(p_details_submitted, false);
  v_complete boolean := v_charges AND v_details;
BEGIN
  IF v_account_id !~ '^acct_[A-Za-z0-9]+$' THEN
    RAISE EXCEPTION 'Invalid Stripe connected account identifier' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  UPDATE public.seller_stripe_accounts
  SET charges_enabled = v_charges,
      payouts_enabled = v_payouts,
      details_submitted = v_details,
      onboarding_complete = v_complete,
      updated_at = now()
  WHERE stripe_account_id = v_account_id
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_stripe_account_by_id(text, boolean, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_stripe_account_by_id(text, boolean, boolean, boolean) TO service_role;

-- RPC 3: Atomically & idempotently record a paid Stripe Checkout order and mark listing sold (service_role only)
CREATE OR REPLACE FUNCTION public.complete_stripe_checkout_order(
  p_listing_id uuid,
  p_checkout_session_id text,
  p_payment_intent_id text,
  p_stripe_account_id text,
  p_buyer_email text,
  p_buyer_name text,
  p_currency text,
  p_amount_cents integer,
  p_platform_fee_cents integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session_id text := regexp_replace(coalesce(p_checkout_session_id, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_payment_intent_id text := nullif(regexp_replace(coalesce(p_payment_intent_id, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  v_account_id text := regexp_replace(coalesce(p_stripe_account_id, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_buyer_email text := lower(left(regexp_replace(regexp_replace(coalesce(p_buyer_email, ''), '[\r\n]+', ' ', 'g'), '^[[:space:]]+|[[:space:]]+$', '', 'g'), 254));
  v_buyer_name text := left(regexp_replace(regexp_replace(coalesce(p_buyer_name, ''), '[\r\n]+', ' ', 'g'), '^[[:space:]]+|[[:space:]]+$', '', 'g'), 120);
  v_currency text := lower(regexp_replace(coalesce(p_currency, 'usd'), '^[[:space:]]+|[[:space:]]+$', '', 'g'));
  v_seller_payout_cents integer;
  v_seller_email text;
  v_listing public.listings;
  v_order public.orders;
BEGIN
  IF v_session_id !~ '^cs_(test|live)_[A-Za-z0-9_]+$' THEN
    RAISE EXCEPTION 'Invalid Stripe Checkout Session identifier' USING ERRCODE = '22023';
  END IF;

  IF v_account_id !~ '^acct_[A-Za-z0-9]+$' THEN
    RAISE EXCEPTION 'Invalid Stripe connected account identifier' USING ERRCODE = '22023';
  END IF;

  IF v_currency !~ '^[a-z]{3}$' THEN
    RAISE EXCEPTION 'Invalid ISO currency code' USING ERRCODE = '22023';
  END IF;

  IF p_amount_cents IS NULL OR p_amount_cents < 50 THEN
    RAISE EXCEPTION 'Order amount must be at least 50 cents' USING ERRCODE = '22023';
  END IF;

  IF p_platform_fee_cents IS NULL OR p_platform_fee_cents < 0 OR p_platform_fee_cents >= p_amount_cents THEN
    RAISE EXCEPTION 'Platform fee must be non-negative and less than order amount' USING ERRCODE = '22023';
  END IF;

  v_seller_payout_cents := p_amount_cents - p_platform_fee_cents;

  -- Idempotency fast path: already recorded for this Stripe Checkout Session
  SELECT * INTO v_order
  FROM public.orders
  WHERE stripe_checkout_session_id = v_session_id;

  IF FOUND THEN
    IF v_order.stripe_account_id <> v_account_id THEN
      RAISE EXCEPTION 'Stripe account does not match existing order' USING ERRCODE = '42501';
    END IF;
    IF v_order.listing_id IS NOT NULL THEN
      UPDATE public.listings
      SET status = 'sold', updated_at = now()
      WHERE id = v_order.listing_id AND status <> 'sold';
    END IF;
    RETURN jsonb_build_object('order', to_jsonb(v_order), 'already_recorded', true);
  END IF;

  IF p_listing_id IS NULL THEN
    RAISE EXCEPTION 'Listing identifier is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = '22023';
  END IF;

  -- Re-check after acquiring listing lock to avoid concurrent webhook/redirect race
  SELECT * INTO v_order
  FROM public.orders
  WHERE stripe_checkout_session_id = v_session_id;

  IF FOUND THEN
    IF v_order.stripe_account_id <> v_account_id THEN
      RAISE EXCEPTION 'Stripe account does not match existing order' USING ERRCODE = '42501';
    END IF;
    IF v_listing.status <> 'sold' THEN
      UPDATE public.listings
      SET status = 'sold', updated_at = now()
      WHERE id = v_listing.id;
    END IF;
    RETURN jsonb_build_object('order', to_jsonb(v_order), 'already_recorded', true);
  END IF;

  v_seller_email := lower(regexp_replace(coalesce(v_listing.seller_email, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'));

  IF NOT EXISTS (
    SELECT 1
    FROM public.seller_stripe_accounts
    WHERE seller_email = v_seller_email
      AND stripe_account_id = v_account_id
  ) THEN
    RAISE EXCEPTION 'Stripe account does not belong to the listing seller' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.orders (
    listing_id,
    stripe_checkout_session_id,
    stripe_payment_intent_id,
    stripe_account_id,
    listing_title,
    listing_image_url,
    seller_email,
    buyer_email,
    buyer_name,
    currency,
    amount_cents,
    platform_fee_cents,
    seller_payout_cents,
    status,
    created_at
  )
  VALUES (
    v_listing.id,
    v_session_id,
    v_payment_intent_id,
    v_account_id,
    v_listing.title,
    coalesce(v_listing.image_url, ''),
    v_seller_email,
    v_buyer_email,
    v_buyer_name,
    v_currency,
    p_amount_cents,
    p_platform_fee_cents,
    v_seller_payout_cents,
    'paid',
    now()
  )
  ON CONFLICT (stripe_checkout_session_id) DO NOTHING
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    SELECT * INTO v_order
    FROM public.orders
    WHERE stripe_checkout_session_id = v_session_id;

    UPDATE public.listings
    SET status = 'sold', updated_at = now()
    WHERE id = v_listing.id AND status <> 'sold';

    RETURN jsonb_build_object('order', to_jsonb(v_order), 'already_recorded', true);
  END IF;

  UPDATE public.listings
  SET status = 'sold', updated_at = now()
  WHERE id = v_listing.id;

  RETURN jsonb_build_object('order', to_jsonb(v_order), 'already_recorded', false);
END;
$$;

REVOKE ALL ON FUNCTION public.complete_stripe_checkout_order(uuid, text, text, text, text, text, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_stripe_checkout_order(uuid, text, text, text, text, text, text, integer, integer) TO service_role;

-- RPC 4: Public-safe list of seller emails ready to accept Stripe Buy Now charges
CREATE OR REPLACE FUNCTION public.get_ready_seller_emails()
RETURNS TABLE (seller_email text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.seller_email
  FROM public.seller_stripe_accounts AS s
  WHERE s.charges_enabled = true
    AND s.onboarding_complete = true
  ORDER BY s.seller_email ASC;
$$;

REVOKE ALL ON FUNCTION public.get_ready_seller_emails() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_ready_seller_emails() TO anon, authenticated, service_role;

-- RPC 5: Public-safe readiness check for a single seller email
CREATE OR REPLACE FUNCTION public.is_seller_stripe_ready(
  p_seller_email text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(regexp_replace(coalesce(p_seller_email, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'));
BEGIN
  IF char_length(v_email) = 0
     OR char_length(v_email) > 254
     OR v_email ~ '[[:space:]]'
     OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.seller_stripe_accounts
    WHERE seller_email = v_email
      AND charges_enabled = true
      AND onboarding_complete = true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_seller_stripe_ready(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_seller_stripe_ready(text) TO anon, authenticated, service_role;
