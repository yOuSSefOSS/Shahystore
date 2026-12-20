# Shahy Bags Store (شاهي باجز ستور)

Bilingual (**Arabic RTL primary**, **English LTR secondary**) luxury boutique e-commerce website for **Shahy Bags Store**, built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase**.

## Features
- **Upgraded Vector Brand Identity**: High-resolution SVG logo & HD Instagram PFP (`public/brand/shahy-pfp-hd.svg`, `public/brand/shahy-logo-mark.svg`) built on the official Shahy palette (`#F6E2E1` Soft Blush, `#EC0D68` Signature Magenta Pink, `#1A1617` Editorial Charcoal).
- **Thin, Minimal Storefront**: No top announcement bar, no search bar — clean, mobile-first boutique navigation.
- **Shop & Out-of-Stock Layer**: Category, color, availability, and price sorting. Out-of-stock bags display a grey translucent overlay with `نفذت الكمية / Out of Stock` — stock counts are never shown.
- **EGP Checkout**: Supports **Cash on Delivery (الدفع عند الاستلام)** and **InstaPay (إنستاباي)** with optional transfer reference & receipt upload.
- **Owner Admin Dashboard (`/admin`)**:
  - Protected with persistent server-side **inescapable rate limiting** (5 failed attempts → escalating lockouts, plus global brute-force protection).
  - Super easy bilingual product management with **multiple images per product**, **interactive crop & resize studio**, and **live storefront card preview** before uploading.
  - 1-click **In Stock / Out of Stock** toggle, Orders management, and editable **Store Settings** (Instagram, WhatsApp, InstaPay, Hero Banner, Shipping fees).

## Quick Start (Local Preview)
```bash
npm install
npm run dev
```
Open `http://localhost:3000` (Storefront) or `http://localhost:3000/admin` (Owner Dashboard).

## Connect Supabase (Option A — Production Setup)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Copy `.env.example` to `.env.local` and fill in your Supabase URL, Anon Key, and Service Role Key:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
   ADMIN_SESSION_SECRET=any-long-random-secret-string
   ```
4. Restart the server (`npm run dev`) or deploy to **Vercel** with those environment variables.
