# Campus Market

Campus Market is a local student classifieds and payments web app built with Next.js, Supabase, Stripe Connect (Sandbox), and Resend. Students browse live campus listings, filter by category or price, publish items with uploaded photos, message sellers by email, connect Stripe accounts for direct payouts, and buy eligible items with Stripe Checkout.

- **Live Production URL:** [https://campus-market-fathur.vercel.app](https://campus-market-fathur.vercel.app)
- **GitHub Repository:** [https://github.com/fathuur7/campus-market](https://github.com/fathuur7/campus-market)
- **Ready-to-Test Stripe Connect Seller (`4242 4242 4242 4242`):** `nurfathurrachman09@gmail.com` (filter `/` using **Buy Now ready**, or open [Dell UltraSharp 27-Inch 4K USB-C Monitor ($285)](https://campus-market-fathur.vercel.app/listing/4d8b9af5-308d-466e-8d02-bd80d1396cca) / [Timemore Chestnut C2 Hand Coffee Grinder ($34)](https://campus-market-fathur.vercel.app/listing/6b0128fe-bcff-4772-b8eb-b88d21466869)).

## Stripe Connect Walkthrough (Test 4)

![Stripe Connect onboarding, Buy Now checkout, and order confirmation walkthrough](docs/media/test4/stripe-demo-preview.gif)

### Stripe Connect Screenshots

| Seller Onboarding Complete (`/connect`) | Conditional `Buy Now` Badges (`/`) |
| --- | --- |
| ![Stripe Connect seller onboarding status ready for Buy Now](docs/media/test4/01-stripe-seller-onboarding.png) | ![Browse feed showing Buy Now tags only on onboarded seller listings](docs/media/test4/02-browse-buy-now-badges.png) |

| Listing Detail with `Buy Now` Breakdown (`/listing/[id]`) | Live Stripe Checkout Sandbox (`4242 4242 4242 4242`) |
| --- | --- |
| ![Listing detail with 90 percent seller payout and 10 percent platform fee](docs/media/test4/03-listing-buy-now.png) | ![Stripe Checkout sandbox session for 120 USD](docs/media/test4/04-stripe-checkout.png) |

| Order Confirmation Receipt (`/checkout/success`) | Auto-Marked `Sold` Listing (`/listing/[id]`) |
| --- | --- |
| ![Order confirmed receipt showing 10 percent fee and 90 percent seller payout](docs/media/test4/05-order-confirmation-success.png) | ![Purchased listing automatically marked Sold with Buy Now removed](docs/media/test4/06-listing-marked-sold.png) |

| Order Saved in Supabase (`public.orders`) |
| --- |
| ![Supabase SQL Editor showing paid order row in public.orders](docs/media/test4/07-supabase-orders-table.png) |

## Marketplace Core Walkthrough (Test 3)

![Campus Market live browse and messaging walkthrough](docs/media/demo-preview.gif)

| Light Studio Browse (`/`) | Darkroom Theme (`/`) |
| --- | --- |
| ![Browse catalog in Light Studio theme](docs/media/01-browse-desktop-light.png) | ![Browse catalog in Darkroom dark theme](docs/media/02-browse-desktop-darkroom.png) |

| Listing Detail Sheet (`/listing/[id]`) | Create Listing Split Preview (`/create`) |
| --- | --- |
| ![Listing detail page with seller card and message form](docs/media/03-listing-detail.png) | ![Create listing form alongside live card preview](docs/media/04-create-split-preview.png) |

| Seller Dashboard & Inbox (`/my-listings`) | Mobile Browse (`375x812`) |
| --- | --- |
| ![Seller dashboard with active listing and incoming buyer inquiry](docs/media/05-seller-dashboard-realtime.png) | ![Responsive mobile catalog view](docs/media/06-browse-mobile.png) |

## Features

### Stripe Connect Payments & Seller Payouts

- **Seller Onboarding (`/connect`):** Sellers enter the contact email used on their listings without creating a separate Campus Market login. `POST /api/stripe/connect/onboard` creates or reuses a Stripe Connect account via Accounts v2 (`dashboard: "full"`, merchant `card_payments` capability), stores the account in `public.seller_stripe_accounts`, and redirects through Stripe Hosted Onboarding.
- **Conditional `Buy Now` Checkout (`POST /api/stripe/checkout`):** Only available listings priced at `$0.50` or more belonging to a seller with `charges_enabled = true` and `onboarding_complete = true` display `Buy Now` tags on `/` and the `Buy Now` card on `/listing/[id]`. Listings from sellers who have not onboarded stay non-purchasable in both UI and server API.
- **Direct Charge + 10% Platform Fee:** Checkout sessions are created directly on the seller's connected account (`stripeAccount`) with `payment_intent_data.application_fee_amount` set to `10%` (`90%` settled to the seller), computed strictly server-side from `public.listings.price`.
- **Connect Webhook + Order Confirmation (`/api/stripe/webhook`, `/checkout/success`):** Verifies Stripe HMAC signatures with `stripe.webhooks.constructEvent()` on raw request bodies, handles `checkout.session.completed` and `account.updated` from connected accounts (`connect: true` / `@accounts`), records paid orders idempotently into `public.orders`, and atomically flips `public.listings.status` to `sold`.
- **Seller Orders View (`/my-listings`):** Authenticated anonymous seller sessions can view completed Stripe sales (`GET /api/stripe/connect/orders`) scoped strictly to their own listings alongside active items and buyer inquiries.

### Marketplace Browse, Messaging & Realtime

- **Live Catalog Browse (`/`):** Server-side paginated catalog from Supabase `public.listings` across 10 categories with keyword search, min/max price bounds, condition, campus location, `Buy Now ready` preset, `Under $50`, `Free pickup`, `Like new`, `Just listed`, watchlist bookmarks, Grid/List toggle, and URL-synced pagination.
- **Create Listing Studio (`/create`):** Four listing types, drag-and-drop photo upload to Supabase `listing-images` storage (JPEG, PNG, WebP, or GIF up to 5 MB), sticky `LiveListingPreview`, and a one-click `Fill sample item` helper.
- **Buyer-to-Seller Messaging (`POST /api/messages`):** Saves inquiries to `public.messages`, increments `inquiry_count` atomically, and triggers Resend email notifications using the database-stored seller email.
- **Light Studio & Darkroom Themes + Supabase Realtime:** Pre-hydration theme persistence plus live `postgres_changes` updates on `public.listings`.

## Security and Architecture

- **Private Billing & Messaging Tables (RLS):**
  - `public.seller_stripe_accounts` and `public.orders` have RLS enabled with **zero** `anon` or `authenticated` policies. Connected `acct_...` IDs and buyer order records are never readable from PostgREST clients.
  - Only two read-only public helper RPCs (`get_ready_seller_emails()` and `is_seller_stripe_ready()`) expose whether a listing's seller email has enabled Stripe payouts.
  - `public.messages` and `public.listing_reports` isolate rows strictly by `auth.uid()` (`buyer_user_id = auth.uid() OR listing_owner_id = auth.uid()`).
- **Server-Only `service_role` Payment RPCs:** `upsert_seller_stripe_account`, `sync_stripe_account_by_id`, and `complete_stripe_checkout_order` (`FOR UPDATE` row lock + unique `stripe_checkout_session_id` idempotency + seller account ownership verification) revoke execute from `PUBLIC`, `anon`, and `authenticated` and grant execute exclusively to `service_role`.
- **Webhook & Checkout Hardening:** Raw-body `stripe-signature` verification, strict `event.account === data.object.id` validation on `account.updated`, server-side price/status/seller lookup in `/api/stripe/checkout` (ignoring any client-supplied price or account), host/origin allowlist in `getSafeAppOrigin()`, and JWT + per-user/per-IP rate limiting on `/api/messages` and Stripe routes.

## Tech Stack

- **Framework:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5`
- **Payments:** Official `stripe` Node SDK (`^23.4.0`), Stripe Connect Sandbox (Direct Charges + 10% `application_fee_amount` + Connect Webhooks)
- **Backend & Data:** Supabase (`@supabase/supabase-js` `2.121.0`) for PostgreSQL, Anonymous Auth, RLS, Realtime, and `listing-images` Storage
- **Styling & Motion:** Tailwind CSS `4.3.3`, OKLCH Light/Darkroom tokens (`src/styles/`), `lucide-react` `1.94.0`, `motion` `15.0.3`
- **Email:** Resend REST API (`src/lib/marketplace/resendNotify.ts`)
- **Hosting:** Vercel Production (`https://campus-market-fathur.vercel.app`)

## Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` (never commit `.env.local` or secret keys):

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Purpose |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project REST, Realtime, and Storage URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project publishable anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase secret key for Stripe webhooks and billing RPCs |
   | `RESEND_API_KEY` | Server-side Resend API key for seller inquiry emails |
   | `RESEND_FROM_EMAIL` | Verified Resend sender address (or `onboarding@resend.dev` in testing mode) |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe Sandbox publishable key (`pk_test_...`) |
   | `STRIPE_SECRET_KEY` | Server-only Stripe Sandbox secret key (`sk_test_...`) |
   | `STRIPE_WEBHOOK_SECRET` | Connect webhook signing secret (`whsec_...`) from `scripts/create-webhook.mjs` |
   | `NEXT_PUBLIC_SITE_URL` | Public production origin (e.g. `https://campus-market-fathur.vercel.app`) |

3. Apply both idempotent SQL migrations in Supabase SQL Editor:
   - [supabase/migrations/001_marketplace_core.sql](supabase/migrations/001_marketplace_core.sql)
   - [supabase/migrations/002_stripe_connect.sql](supabase/migrations/002_stripe_connect.sql)

4. Register the Stripe Connect webhook (`connect: true`) against your public production URL once deployed:

   ```bash
   WEBHOOK_URL=https://YOUR-APP.vercel.app/api/stripe/webhook node --env-file=.env.local scripts/create-webhook.mjs
   ```

5. Run locally or verify static gates:

   ```bash
   npm run dev
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

## Verification Summary

- **Static & Build Gates:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` all exited `0` with zero warnings.
- **Test 4 Stripe Connect Security Penetration Suite:** `67/67` automated security checks passed (`anon`/`authenticated` `42501` blocks on `seller_stripe_accounts`, `orders`, and privileged RPCs; `X-Forwarded-Host` origin spoofing rejection; un-onboarded/sold/free checkout blocking; missing/forged webhook signature `400`; account-mismatch `403`; replay idempotency `200`; `/api/stripe/connect/orders` `401` and cross-user isolation).
- **Test 4 Live Stripe Sandbox & Production Verification (`https://campus-market-fathur.vercel.app`):**
  - Connected seller `nurfathurrachman09@gmail.com` (`acct_...Oi1x`) completed Stripe Hosted Onboarding (`charges_enabled = true`, `payouts_enabled = true`).
  - Live `4242 4242 4242 4242` purchase of `Sony ZV-E10 Vlogging Camera Kit` (`$120.00`) succeeded via Stripe Checkout (`pi_3UpATwIFSJf0Oi1x0dGkscBw`), collected `$12.00` (`10%`) platform application fee (`fee_1UpATzIFSJf0Oi1xJtJJyVKz`), delivered Connect webhook `checkout.session.completed` (`pending_webhooks = 0`), saved order `4c8a983d-4fdd-420d-a574-74cf445b67ae` in Supabase `public.orders`, and automatically flipped the listing to `Sold`.
- **Test 3 Core Security & Playwright QA:** `70/70` core marketplace security checks and `32/32` two-session Realtime Playwright checks passed.
