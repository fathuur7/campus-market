# Campus Market

Campus Market is a local student classifieds web app built with Next.js, Supabase, and Resend. Students browse live campus listings, filter by category or price, publish items with uploaded photos, contact sellers by email, and manage active or sold posts from a seller dashboard.

- **Live Production URL:** [https://campus-market-fathur.vercel.app](https://campus-market-fathur.vercel.app)
- **GitHub Repository:** [https://github.com/fathuur7/campus-market](https://github.com/fathuur7/campus-market)

![Campus Market live walkthrough](docs/media/demo-preview.gif)

## Screenshots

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

### Core Pass Criteria

- **Live Catalog Browse (`/`):** Loads student listings from Supabase `public.listings` across 10 categories (`Electronics`, `Vehicles`, `Sporting Goods`, `Home Goods`, `Apparel`, `Musical Instruments`, `Office Supplies`, `Hobbies`, `Books & Study`, `Free Stuff`). Supports keyword search, min/max price bounds, condition filter, campus location filter, and hide-sold filtering.
- **Listing Detail View (`/listing/[id]`):** Displays high-resolution listing photography with a click-to-zoom `PhotoLightbox`, full description, category/condition/age/inquiry metadata, seller card with link to all posts by that seller, campus meetup safety tips, and related listings.
- **Create Listing Studio (`/create`):** Offers 4 listing types (`Item for sale`, `Vehicle for sale`, `Room or sublet`, `Free stuff`), drag-and-drop photo upload to the Supabase `listing-images` bucket (JPEG, PNG, WebP, or GIF up to 5 MB), client and database validation, a one-click `Fill sample item` helper, and a sticky `LiveListingPreview` panel.
- **Buyer-to-Seller Messaging (`POST /api/messages`):** Sends inquiries with quick starter prompts, saves messages to Supabase `public.messages`, increments `inquiry_count` in one transaction, and dispatches email notifications via Resend.

### Bonuses and UX Polish

- **Light Studio and Darkroom Themes:** Persists theme preference in `localStorage` with a pre-hydration inline script so reloads keep the chosen palette without flashing.
- **Seller Management Dashboard (`/my-listings`):** Lists items owned by the current anonymous session with `Mark as sold` / `Relist` controls, two-step deletion (`Delete` then `Confirm delete`), and `SellerInboxList` showing incoming buyer inquiries with `Reply by email` links.
- **Watchlist, Presets, and Moderation:** Includes browser-saved watchlist bookmarks, Grid and List layouts, quick presets (`Under $50`, `Free pickup`, `Like new`, `Just listed`), copy-link sharing, and a `ReportListingDialog` (`spam`, `prohibited`, `already_sold`, `suspicious_price`).

### Multi-User Scale and Live Sync

- **Supabase Realtime Catalog Sync:** Subscribes to `postgres_changes` on `public.listings` (`REPLICA IDENTITY FULL`) so open browser sessions see newly published items, status flips to `Sold`, and removed listings without reloading.
- **URL-Synced Pagination and Filters:** Syncs `page`, `size` (`8`, `12`, or `16` items per page), `category`, `q`, `min`, `max`, `condition`, `location`, `sort`, `hideSold`, `saved`, and `view` in query parameters so filtered views are shareable.

## Security and Architecture

- **Silent Anonymous Authentication:** `ensureAnonymousSession()` signs visitors into Supabase Anonymous Auth on write actions or dashboard access. Sellers own their listings (`owner_id = auth.uid()`) and buyers own their sent inquiries (`buyer_user_id = auth.uid()`) without a signup wall.
- **Privacy-Isolated Row Level Security (RLS):**
  - `public.listings`: Public `SELECT` for `anon` and `authenticated`; direct `INSERT`, `UPDATE`, and `DELETE` are revoked from client roles.
  - `public.messages`: `SELECT` is restricted to `buyer_user_id = auth.uid() OR listing_owner_id = auth.uid()`. Excluded from `supabase_realtime` so private buyer emails and inquiry bodies never broadcast over realtime channels.
  - `public.listing_reports`: `SELECT` is restricted to `reporter_user_id = auth.uid()` with a unique `(listing_id, reporter_user_id)` constraint.
- **Five `SECURITY DEFINER` RPCs:** Every mutation passes through a hardened Postgres function (`SET search_path = public, pg_temp`, `EXECUTE` granted only to `authenticated`):
  1. `create_marketplace_listing`: Enforces field lengths, price bounds (`0` to `999999.99`), allowed categories/conditions/types, email regex, and a valid Supabase `listing-images` storage URL.
  2. `update_listing_status`: Updates `status` (`available` or `sold`) only where `owner_id = auth.uid()`.
  3. `delete_marketplace_listing`: Deletes a row only where `owner_id = auth.uid()`.
  4. `create_listing_message`: Locks the target listing row (`FOR UPDATE`), blocks messages to `sold` listings, reads `seller_email` from `public.listings`, inserts into `public.messages`, and increments `inquiry_count` in one transaction.
  5. `report_marketplace_listing`: Upserts a per-reporter moderation report.
- **Anti-Open-Relay Email Delivery and Rate Limiting:** `POST /api/messages` verifies the caller's Supabase Bearer JWT with `supabase.auth.getUser()`, ignores client-supplied recipient addresses by reading `seller_email` from the `create_listing_message` RPC output, and enforces rate limits of `5` requests/minute per authenticated user and `20` requests/minute per client IP (`HTTP 429` with `Retry-After: 60`).
- **Resend Email Notification Behavior:** Sends formatted HTML and plain-text emails through the Resend REST API with `reply_to` set to the buyer's email. In Resend testing mode (`onboarding@resend.dev`), emails deliver to the Resend account owner address (`status: "sent"`); inquiries targeting external unverified addresses still save to Supabase and return a `sandbox_restricted` status until a custom sending domain is verified in Resend.

## Tech Stack

- **Framework:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5`
- **Styling & UI:** Tailwind CSS `4.3.3`, custom design tokens (`src/styles/`), `lucide-react` `1.94.0`, `motion` `15.0.3`
- **Backend & Data:** Supabase (`@supabase/supabase-js` `2.121.0`) for PostgreSQL, Anonymous Auth, RLS, Realtime, and `listing-images` Storage
- **Email:** Resend REST API (`src/lib/marketplace/resendNotify.ts`, `src/lib/marketplace/emailTemplate.ts`)
- **Hosting:** Vercel Production (`https://campus-market-fathur.vercel.app`)

## Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and fill in your Supabase and Resend credentials:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Purpose |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project REST/Realtime/Storage URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project publishable anon key |
   | `RESEND_API_KEY` | Server-side Resend API key for seller notifications |
   | `RESEND_FROM_EMAIL` | Verified sender address (or `onboarding@resend.dev` in testing mode) |

3. Apply the idempotent database schema, RLS policies, RPCs, Realtime publication, storage bucket, and 18 curated seed listings in Supabase SQL Editor using [supabase/migrations/001_marketplace_core.sql](supabase/migrations/001_marketplace_core.sql). Ensure Anonymous Sign-Ins are enabled in Supabase Auth settings.

4. Start the development server or run static checks:

   ```bash
   npm run dev
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

## Verification Summary

- **Build & Static Analysis:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` all exited `0`.
- **Security Penetration Suite:** `70/70` automated security checks passed covering direct-write denial, `messages` and `listing_reports` RLS isolation, cross-user status/delete ownership blocks, RPC input validation, storage path restrictions, JWT auth checks, anti-open-relay email enforcement, and rate limiting.
- **2-Session Playwright QA:** `32/32` end-to-end checks passed locally across two concurrent browser sessions (Seller A + Buyer B) verifying live Realtime catalog updates, buyer inquiry delivery, seller inbox visibility, live `Sold` status sync, and live deletion sync.
- **Live Vercel Production QA:** Verified public unauthenticated `HTTP 200` on `/`, `/create`, `/my-listings`, `/listing/[id]`, and `/icon.svg`, zero console errors, zero page errors, zero failed network requests, zero broken images, and zero horizontal overflow across `1440x900` desktop and `375x812` mobile viewports, ending with the baseline `18` seeded listings intact.
