-- Campus Marketplace Core Schema, Privacy-Isolated Messages, Reports, Atomic RPCs, Realtime, Storage & Seed.
-- Idempotent migration: safe to re-run. Does NOT touch online_rooms, posts, post_likes, wall_meta, or wall-photos.

CREATE TABLE IF NOT EXISTS public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric(10, 2) NOT NULL,
  category text NOT NULL,
  condition text NOT NULL DEFAULT 'Used - Good',
  listing_type text NOT NULL DEFAULT 'item',
  location text NOT NULL DEFAULT 'Palo Alto, CA',
  seller_name text NOT NULL DEFAULT 'Campus Seller',
  seller_email text NOT NULL,
  image_url text NOT NULL,
  status text NOT NULL DEFAULT 'available',
  inquiry_count integer NOT NULL DEFAULT 0,
  owner_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listings_title_len_check CHECK (
    char_length(regexp_replace(coalesce(title, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 3 AND 120
  ),
  CONSTRAINT listings_description_len_check CHECK (char_length(description) <= 2000),
  CONSTRAINT listings_price_range_check CHECK (price >= 0 AND price <= 999999.99),
  CONSTRAINT listings_category_check CHECK (
    category IN (
      'Electronics',
      'Vehicles',
      'Sporting Goods',
      'Home Goods',
      'Apparel',
      'Musical Instruments',
      'Office Supplies',
      'Hobbies',
      'Books & Study',
      'Free Stuff'
    )
  ),
  CONSTRAINT listings_condition_check CHECK (
    condition IN ('New', 'Used - Like New', 'Used - Good', 'Used - Fair')
  ),
  CONSTRAINT listings_listing_type_check CHECK (
    listing_type IN ('item', 'vehicle', 'rental', 'free')
  ),
  CONSTRAINT listings_location_len_check CHECK (
    char_length(regexp_replace(coalesce(location, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 2 AND 100
  ),
  CONSTRAINT listings_seller_name_len_check CHECK (
    char_length(regexp_replace(coalesce(seller_name, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 1 AND 80
  ),
  CONSTRAINT listings_seller_email_check CHECK (
    seller_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  ),
  CONSTRAINT listings_image_url_check CHECK (
    image_url ~ '^(/images/listings/[A-Za-z0-9._-]+|https://mznackmicywttnghijfc\.supabase\.co/storage/v1/object/public/listing-images/[A-Za-z0-9._/-]+)$'
    AND image_url NOT LIKE '%..%'
  ),
  CONSTRAINT listings_status_check CHECK (status IN ('available', 'sold')),
  CONSTRAINT listings_inquiry_count_check CHECK (inquiry_count >= 0)
);

CREATE INDEX IF NOT EXISTS idx_listings_created_at_desc
  ON public.listings (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_listings_category_created_at
  ON public.listings (category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_status_created_at
  ON public.listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_price
  ON public.listings (price);
CREATE INDEX IF NOT EXISTS idx_listings_owner_id
  ON public.listings (owner_id) WHERE owner_id IS NOT NULL;

ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings REPLICA IDENTITY FULL;
REVOKE ALL ON TABLE public.listings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.listings TO anon, authenticated;

DROP POLICY IF EXISTS listings_public_select ON public.listings;
CREATE POLICY listings_public_select
  ON public.listings
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  listing_owner_id uuid NULL,
  buyer_user_id uuid NOT NULL,
  buyer_name text NOT NULL,
  buyer_email text NOT NULL,
  seller_email text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT messages_buyer_name_len_check CHECK (
    char_length(regexp_replace(coalesce(buyer_name, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 1 AND 80
  ),
  CONSTRAINT messages_buyer_email_check CHECK (
    buyer_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  ),
  CONSTRAINT messages_seller_email_check CHECK (
    seller_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
  ),
  CONSTRAINT messages_body_len_check CHECK (
    char_length(regexp_replace(coalesce(message, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 1 AND 1000
  )
);

CREATE INDEX IF NOT EXISTS idx_messages_listing_created_at
  ON public.messages (listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_listing_owner_created_at
  ON public.messages (listing_owner_id, created_at DESC) WHERE listing_owner_id IS NOT NULL;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.messages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.messages TO authenticated;

DROP POLICY IF EXISTS messages_own_select ON public.messages;
CREATE POLICY messages_own_select
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (buyer_user_id = auth.uid() OR listing_owner_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.listing_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  reporter_user_id uuid NOT NULL,
  reason text NOT NULL,
  details text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listing_reports_reason_check CHECK (
    reason IN ('spam', 'prohibited', 'already_sold', 'suspicious_price')
  ),
  CONSTRAINT listing_reports_details_len_check CHECK (char_length(details) <= 500),
  CONSTRAINT listing_reports_listing_reporter_unique UNIQUE (listing_id, reporter_user_id)
);

ALTER TABLE public.listing_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.listing_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.listing_reports TO authenticated;

DROP POLICY IF EXISTS listing_reports_own_select ON public.listing_reports;
CREATE POLICY listing_reports_own_select
  ON public.listing_reports
  FOR SELECT
  TO authenticated
  USING (reporter_user_id = auth.uid());

-- RPC 1: Create a new marketplace listing (authenticated only, strict storage URL)
CREATE OR REPLACE FUNCTION public.create_marketplace_listing(
  p_title text,
  p_description text,
  p_price numeric,
  p_category text,
  p_condition text,
  p_listing_type text,
  p_location text,
  p_seller_name text,
  p_seller_email text,
  p_image_url text
)
RETURNS public.listings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_title text := regexp_replace(coalesce(p_title, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_description text := regexp_replace(coalesce(p_description, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_category text := regexp_replace(coalesce(p_category, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_condition text := regexp_replace(coalesce(p_condition, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_listing_type text := lower(regexp_replace(coalesce(p_listing_type, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'));
  v_location text := regexp_replace(coalesce(p_location, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_seller_name text := regexp_replace(coalesce(p_seller_name, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_seller_email text := regexp_replace(coalesce(p_seller_email, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_image_url text := regexp_replace(coalesce(p_image_url, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_price numeric(10, 2);
  v_listing public.listings;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a listing' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_title) < 3 OR char_length(v_title) > 120 THEN
    RAISE EXCEPTION 'Listing title must be between 3 and 120 characters' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_description) > 2000 THEN
    RAISE EXCEPTION 'Listing description must be 2000 characters or fewer' USING ERRCODE = '22023';
  END IF;

  IF v_category NOT IN (
    'Electronics', 'Vehicles', 'Sporting Goods', 'Home Goods', 'Apparel',
    'Musical Instruments', 'Office Supplies', 'Hobbies', 'Books & Study', 'Free Stuff'
  ) THEN
    RAISE EXCEPTION 'Choose a valid marketplace category' USING ERRCODE = '22023';
  END IF;

  IF v_condition NOT IN ('New', 'Used - Like New', 'Used - Good', 'Used - Fair') THEN
    RAISE EXCEPTION 'Choose a valid listing condition' USING ERRCODE = '22023';
  END IF;

  IF v_listing_type NOT IN ('item', 'vehicle', 'rental', 'free') THEN
    RAISE EXCEPTION 'Choose a valid listing type' USING ERRCODE = '22023';
  END IF;

  IF v_listing_type = 'free' THEN
    v_price := 0.00;
  ELSE
    IF p_price IS NULL OR p_price = 'NaN'::numeric OR p_price < 0 OR p_price > 999999.99 THEN
      RAISE EXCEPTION 'Price must be between 0 and 999999.99' USING ERRCODE = '22023';
    END IF;
    v_price := round(p_price, 2);
  END IF;

  IF char_length(v_location) < 2 OR char_length(v_location) > 100 THEN
    RAISE EXCEPTION 'Location must be between 2 and 100 characters' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_seller_name) < 1 OR char_length(v_seller_name) > 80 THEN
    RAISE EXCEPTION 'Seller name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_seller_email) > 254 OR v_seller_email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
    RAISE EXCEPTION 'Enter a valid seller email address' USING ERRCODE = '22023';
  END IF;

  IF v_image_url !~ '^https://mznackmicywttnghijfc\.supabase\.co/storage/v1/object/public/listing-images/[A-Za-z0-9._/-]+$'
     OR v_image_url LIKE '%..%'
     OR v_image_url ~ '/listing-images//' THEN
    RAISE EXCEPTION 'Listing photo must be uploaded to the listing-images storage bucket' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.listings (
    title, description, price, category, condition, listing_type,
    location, seller_name, seller_email, image_url,
    status, inquiry_count, owner_id, created_at, updated_at
  )
  VALUES (
    v_title, v_description, v_price, v_category, v_condition, v_listing_type,
    v_location, v_seller_name, v_seller_email, v_image_url,
    'available', 0, v_uid, now(), now()
  )
  RETURNING * INTO v_listing;

  RETURN v_listing;
END;
$$;

REVOKE ALL ON FUNCTION public.create_marketplace_listing(text, text, numeric, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_marketplace_listing(text, text, numeric, text, text, text, text, text, text, text) TO authenticated;

-- RPC 2: Update own listing status (available / sold)
CREATE OR REPLACE FUNCTION public.update_listing_status(
  p_listing_id uuid,
  p_status text
)
RETURNS public.listings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_status text := lower(regexp_replace(coalesce(p_status, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'));
  v_listing public.listings;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to update listing status' USING ERRCODE = '42501';
  END IF;

  IF p_listing_id IS NULL THEN
    RAISE EXCEPTION 'Listing identifier is required' USING ERRCODE = '22023';
  END IF;

  IF v_status NOT IN ('available', 'sold') THEN
    RAISE EXCEPTION 'Listing status must be available or sold' USING ERRCODE = '22023';
  END IF;

  UPDATE public.listings
  SET status = v_status, updated_at = now()
  WHERE id = p_listing_id AND owner_id = v_uid
  RETURNING * INTO v_listing;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not authorized to update this listing' USING ERRCODE = '42501';
  END IF;

  RETURN v_listing;
END;
$$;

REVOKE ALL ON FUNCTION public.update_listing_status(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_listing_status(uuid, text) TO authenticated;

-- RPC 3: Delete own marketplace listing
CREATE OR REPLACE FUNCTION public.delete_marketplace_listing(
  p_listing_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_deleted_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to delete a listing' USING ERRCODE = '42501';
  END IF;

  IF p_listing_id IS NULL THEN
    RAISE EXCEPTION 'Listing identifier is required' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.listings
  WHERE id = p_listing_id AND owner_id = v_uid
  RETURNING id INTO v_deleted_id;

  IF v_deleted_id IS NULL THEN
    RAISE EXCEPTION 'Not authorized to delete this listing' USING ERRCODE = '42501';
  END IF;

  RETURN v_deleted_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_marketplace_listing(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_marketplace_listing(uuid) TO authenticated;

-- RPC 4: Create a privacy-isolated buyer inquiry & increment inquiry_count atomically
CREATE OR REPLACE FUNCTION public.create_listing_message(
  p_listing_id uuid,
  p_buyer_name text,
  p_buyer_email text,
  p_message text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_buyer_name text := regexp_replace(coalesce(p_buyer_name, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_buyer_email text := regexp_replace(coalesce(p_buyer_email, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_message text := regexp_replace(coalesce(p_message, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_listing public.listings;
  v_msg public.messages;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to message a seller' USING ERRCODE = '42501';
  END IF;

  IF p_listing_id IS NULL THEN
    RAISE EXCEPTION 'Listing identifier is required' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_buyer_name) < 1 OR char_length(v_buyer_name) > 80 THEN
    RAISE EXCEPTION 'Buyer name must be between 1 and 80 characters' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_buyer_email) > 254 OR v_buyer_email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
    RAISE EXCEPTION 'Enter a valid buyer email address' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_message) < 1 OR char_length(v_message) > 1000 THEN
    RAISE EXCEPTION 'Message must be between 1 and 1000 characters' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.status = 'sold' THEN
    RAISE EXCEPTION 'Cannot send messages for a sold listing' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.messages (
    listing_id,
    listing_owner_id,
    buyer_user_id,
    buyer_name,
    buyer_email,
    seller_email,
    message,
    created_at
  )
  VALUES (
    v_listing.id,
    v_listing.owner_id,
    v_uid,
    v_buyer_name,
    v_buyer_email,
    v_listing.seller_email,
    v_message,
    now()
  )
  RETURNING * INTO v_msg;

  UPDATE public.listings
  SET inquiry_count = inquiry_count + 1, updated_at = now()
  WHERE id = v_listing.id;

  RETURN jsonb_build_object(
    'message', to_jsonb(v_msg),
    'listing_title', v_listing.title,
    'listing_price', v_listing.price,
    'seller_name', v_listing.seller_name,
    'seller_email', v_listing.seller_email
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_listing_message(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_listing_message(uuid, text, text, text) TO authenticated;

-- RPC 5: Report a marketplace listing (idempotent per reporter)
CREATE OR REPLACE FUNCTION public.report_marketplace_listing(
  p_listing_id uuid,
  p_reason text,
  p_details text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_reason text := lower(regexp_replace(coalesce(p_reason, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'));
  v_details text := regexp_replace(coalesce(p_details, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
  v_report_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to report a listing' USING ERRCODE = '42501';
  END IF;

  IF p_listing_id IS NULL THEN
    RAISE EXCEPTION 'Listing identifier is required' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = p_listing_id) THEN
    RAISE EXCEPTION 'Listing not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_reason NOT IN ('spam', 'prohibited', 'already_sold', 'suspicious_price') THEN
    RAISE EXCEPTION 'Select a valid report reason' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_details) > 500 THEN
    RAISE EXCEPTION 'Report details must be 500 characters or fewer' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.listing_reports (
    listing_id,
    reporter_user_id,
    reason,
    details,
    created_at
  )
  VALUES (p_listing_id, v_uid, v_reason, v_details, now())
  ON CONFLICT (listing_id, reporter_user_id) DO UPDATE
    SET reason = EXCLUDED.reason,
        details = EXCLUDED.details
  RETURNING id INTO v_report_id;

  RETURN v_report_id;
END;
$$;

REVOKE ALL ON FUNCTION public.report_marketplace_listing(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_marketplace_listing(uuid, text, text) TO authenticated;

-- Realtime Publication (listings only; messages & reports stay private)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'listings'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.listings;
  END IF;
END
$$;

-- Storage Bucket: listing-images (public read, authenticated image insert, no update/delete)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'listing-images',
  'listing-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS listing_images_public_select ON storage.objects;
CREATE POLICY listing_images_public_select
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'listing-images');

DROP POLICY IF EXISTS listing_images_auth_insert ON storage.objects;
CREATE POLICY listing_images_auth_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'listing-images'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp', 'gif')
  );

DROP POLICY IF EXISTS listing_images_public_update ON storage.objects;
DROP POLICY IF EXISTS listing_images_auth_update ON storage.objects;
DROP POLICY IF EXISTS listing_images_public_delete ON storage.objects;
DROP POLICY IF EXISTS listing_images_auth_delete ON storage.objects;

-- Seed 18 curated campus listings only when public.listings is empty
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.listings) THEN
    INSERT INTO public.listings (
      title, description, price, category, condition, listing_type,
      location, seller_name, seller_email, image_url,
      status, inquiry_count, owner_id, created_at, updated_at
    )
    VALUES
      (
        'Polygon Path 2 Commuter Bike (Frame M)',
        'Aluminum commuter bike ridden two semesters between Keputih and the engineering buildings. Shimano 3x8 gears shift cleanly, hydraulic disc brakes were bled last month, and both 700x40c tires have plenty of tread left. Small paint scuff on the chainstay from a bike rack. Rear rack and U-lock included.',
        240.00, 'Vehicles', 'Used - Good', 'vehicle',
        'Sukolilo, Surabaya', 'Raka Pratama', 'raka.pratama@campus.edu', '/images/listings/bike.jpg',
        'available', 4, NULL, now() - interval '2 hours', now() - interval '2 hours'
      ),
      (
        'Dell UltraSharp 27-Inch 4K USB-C Monitor',
        'Sharp 4K IPS Black panel with built-in 90W USB-C hub so one cable charges a laptop and drives display output. No dead pixels, clean anti-glare coating, and height-adjustable stand rotates smoothly to portrait mode. Includes original power cord, USB-C cable, and HDMI cable.',
        285.00, 'Electronics', 'Used - Like New', 'item',
        'Keputih, Surabaya', 'Nur Fathur Rachman', 'nurfathurrachman09@gmail.com', '/images/listings/monitor.jpg',
        'available', 5, NULL, now() - interval '3 hours', now() - interval '3 hours'
      ),
      (
        'Keychron K2 V2 Mechanical Keyboard (Brown Switches)',
        '75 percent wireless Bluetooth and USB-C keyboard with tactile Gateron Brown switches and aluminum frame. Works on both macOS and Windows with the extra keycaps still in the original box. Selling because I switched to a split ergonomic board for thesis writing. Includes braided USB-C cable and keycap puller.',
        68.00, 'Electronics', 'Used - Like New', 'item',
        'College Terrace, Palo Alto', 'Hannah Lin', 'hannah.lin@campus.edu', '/images/listings/keyboard.jpg',
        'available', 3, NULL, now() - interval '5 hours', now() - interval '5 hours'
      ),
      (
        'Landyachtz Dinghy 28.5-Inch Campus Cruiser Skateboard',
        '7-ply maple mini cruiser fitted with 63mm Fatty Hawgs wheels that roll smoothly over cracked campus sidewalks. Bearings were cleaned and oiled last month and trucks turn quietly without wheel bite. Light tail scuff from curb drops, grip tape still holds solidly.',
        78.00, 'Sporting Goods', 'Used - Good', 'item',
        'Northside, Berkeley', 'Devon Morales', 'devon.morales@campus.edu', '/images/listings/skateboard.jpg',
        'sold', 4, NULL, now() - interval '14 hours', now() - interval '14 hours'
      ),
      (
        'Sony WH-1000XM4 Wireless Headphones',
        'Black over-ear noise-canceling headphones bought one year ago for late-night library study sessions. Battery still holds around 26 hours with ANC turned on. Ear pads are clean with no peeling. Comes with the hard zip case, 3.5mm audio cable, and short charging cable.',
        155.00, 'Electronics', 'Used - Like New', 'item',
        'Dharmawangsa, Surabaya', 'Nadia Kusuma', 'nadia.kusuma@campus.edu', '/images/listings/headphones.jpg',
        'available', 6, NULL, now() - interval '19 hours', now() - interval '19 hours'
      ),
      (
        'Adjustable Mesh Ergonomic Desk Chair with Lumbar Support',
        'Breathable mesh-back task chair with adjustable seat height, tilt lock, and sliding lumbar pad. Gas cylinder holds height firmly and quiet casters roll cleanly without marking dorm floors. Foam seat cushion has light normal use from one academic year.',
        92.00, 'Office Supplies', 'Used - Good', 'item',
        'Escondido Village, Palo Alto', 'Priya Nair', 'priya.nair@campus.edu', '/images/listings/chair.jpg',
        'available', 2, NULL, now() - interval '23 hours', now() - interval '23 hours'
      ),
      (
        'Algorithms & Systems Engineering Textbook Set (3 Books)',
        'Bundle of three core upper-division texts: Introduction to Algorithms (4th ed), Computer Systems: A Programmer''s Perspective, and Designing Data-Intensive Applications. Bindings are tight with a few neat pencil margin notes and zero highlighted pages.',
        46.00, 'Books & Study', 'Used - Good', 'item',
        'Southside, Berkeley', 'Kevin Park', 'kevin.park@campus.edu', '/images/listings/textbooks.jpg',
        'available', 3, NULL, now() - interval '1 day 3 hours', now() - interval '1 day 3 hours'
      ),
      (
        'Timemore Chestnut C2 Hand Coffee Grinder',
        'Unopened duplicate gift with CNC stainless steel conical burrs and dual-bearing shaft for consistent pour-over and AeroPress grinds. Knurled aluminum body grips well and grinds 20 grams of beans in about 40 seconds. Includes original box, drawstring pouch, and cleaning brush.',
        34.00, 'Home Goods', 'New', 'item',
        'Gebang, Surabaya', 'Nur Fathur Rachman', 'nurfathurrachman09@gmail.com', '/images/listings/coffee_grinder.jpg',
        'available', 3, NULL, now() - interval '1 day 12 hours', now() - interval '1 day 12 hours'
      ),
      (
        'Fjallraven Raven 20L Campus Laptop Backpack (Navy)',
        'Durable G-1000 HeavyDuty Eco canvas backpack with a padded 15-inch laptop sleeve, fleece-lined glasses pocket, and deep side bottle pockets. Carried for one quarter only; all YKK zippers glide cleanly with no fraying or stains.',
        58.00, 'Apparel', 'Used - Like New', 'item',
        'College Terrace, Palo Alto', 'Maya Brooks', 'maya.brooks@campus.edu', '/images/listings/backpack.jpg',
        'available', 2, NULL, now() - interval '1 day 15 hours', now() - interval '1 day 15 hours'
      ),
      (
        'Yamaha FG800 Acoustic Guitar with Gig Bag',
        'Solid spruce top dreadnought acoustic guitar with straight neck and comfortable string action. Restrung two weeks ago with phosphor bronze light strings. One light pick mark below the soundhole, no cracks or buzzing frets. Includes a padded nylon gig bag, clip-on tuner, and brass capo.',
        145.00, 'Musical Instruments', 'Used - Good', 'item',
        'Escondido Village, Palo Alto', 'Daniel Okafor', 'daniel.okafor@campus.edu', '/images/listings/guitar.jpg',
        'available', 5, NULL, now() - interval '1 day 17 hours', now() - interval '1 day 17 hours'
      ),
      (
        'Architect Swing-Arm Desk Lamp with Clamp Base',
        'Heavy steel drafting lamp with spring-balanced arm and both a weighted table base and a screw clamp for thin desks. Holds position without sagging and takes standard E27 bulbs. Includes a flicker-free 3000K warm LED bulb. Moving rooms next week so clearing out studio desk gear.',
        24.00, 'Home Goods', 'Used - Like New', 'item',
        'Mulyorejo, Surabaya', 'Tania Wibowo', 'tania.wibowo@campus.edu', '/images/listings/lamp.jpg',
        'available', 1, NULL, now() - interval '4 days', now() - interval '4 days'
      ),
      (
        'Canon AE-1 35mm Film Camera with 50mm f/1.8 Lens',
        'Classic silver-top 35mm SLR film camera tested with two rolls of Kodak Gold last month. Shutter speeds sound accurate, light meter needle responds cleanly, and light seals were replaced in October. Brassing along the bottom plate and minor dust in the viewfinder that does not affect negatives. Fresh 4LR44 battery installed.',
        185.00, 'Hobbies', 'Used - Fair', 'item',
        'Downtown Palo Alto', 'Marco Alvarez', 'marco.alvarez@campus.edu', '/images/listings/camera.jpg',
        'available', 7, NULL, now() - interval '6 days', now() - interval '6 days'
      ),
      (
        'Calculus, Physics & Linear Algebra Problem Workbooks',
        'Clearing my bookshelf before graduation. Four paperback problem sets covering multivariable calculus, introductory mechanics, and linear algebra proofs. Covers show shelf wear and some penciled answers inside, still very useful for exam drill practice.',
        0.00, 'Free Stuff', 'Used - Fair', 'free',
        'Gubeng, Surabaya', 'Sinta Permata', 'sinta.permata@campus.edu', '/images/listings/textbooks.jpg',
        'available', 8, NULL, now() - interval '7 days', now() - interval '7 days'
      ),
      (
        'Keychron K6 65% Hot-Swap Wireless Keyboard (Red Switches)',
        'Compact 65 percent hot-swappable Bluetooth keyboard with smooth Gateron Red linear switches and white backlight. Stabilizers were lightly lubed and keycaps ultrasonic-cleaned before listing. Includes original box, switch puller, and USB-C cable.',
        52.00, 'Electronics', 'Used - Good', 'item',
        'Keputih, Surabaya', 'Nur Fathur Rachman', 'nurfathurrachman09@gmail.com', '/images/listings/keyboard.jpg',
        'sold', 6, NULL, now() - interval '8 days', now() - interval '8 days'
      ),
      (
        'State Bicycle 4130 Chromoly Single-Speed Bike (55cm)',
        'Lightweight steel single-speed set up on the freewheel side of the flip-flop hub, with front and rear caliper brakes installed. Chain tensioned last week and new bar tape wrapped in November. Cosmetic scratches on the top tube from locking up on campus.',
        165.00, 'Vehicles', 'Used - Fair', 'vehicle',
        'Elmwood, Berkeley', 'Owen Chen', 'owen.chen@campus.edu', '/images/listings/bike.jpg',
        'available', 3, NULL, now() - interval '9 days', now() - interval '9 days'
      ),
      (
        'Drafting Stool & Studio Task Chair with Footring',
        'Supportive mesh studio chair used at an architecture drafting desk for two semesters. Flip-up armrests tuck under narrow dorm tables, and all wheels glide smoothly without wobble. Clean upholstery and sturdy nylon base.',
        64.00, 'Office Supplies', 'Used - Good', 'item',
        'Dago, Bandung', 'Galih Pratama', 'galih.pratama@campus.edu', '/images/listings/chair.jpg',
        'available', 1, NULL, now() - interval '10 days', now() - interval '10 days'
      ),
      (
        'Arbor Pilsner 29-Inch Bamboo Mini Cruiser Board',
        'Paris Street 129mm trucks paired with soft 61mm 78A Bogart wheels made for quick rides between dorms and lecture halls. Clear recycled-glass grip shows the bamboo grain cleanly. Ridden fewer than ten times.',
        62.00, 'Sporting Goods', 'Used - Like New', 'item',
        'Cisitu, Bandung', 'Reza Mahendra', 'reza.mahendra@campus.edu', '/images/listings/skateboard.jpg',
        'available', 2, NULL, now() - interval '11 days', now() - interval '11 days'
      ),
      (
        'Clip-On Metal Reading Lamp with Warm LED Bulb',
        'Simple matte-metal clip lamp that clamps onto dorm headboards or bookshelves up to 4cm thick. Switch on the cord works reliably and includes a working 2700K LED bulb. Minor scuffs on the shade rim.',
        0.00, 'Free Stuff', 'Used - Fair', 'free',
        'Northside, Berkeley', 'Claire Bennett', 'claire.bennett@campus.edu', '/images/listings/lamp.jpg',
        'available', 5, NULL, now() - interval '12 days', now() - interval '12 days'
      );
  END IF;
END
$$;
