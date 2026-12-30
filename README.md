# Shahy Bags Store (شاهي باجز ستور)

Bilingual (English default, Arabic RTL toggle) boutique e-commerce site for **Shahy Bags Store**, built with **Next.js (App Router)**, **Tailwind CSS**, **Firebase Firestore** (data) and **Vercel Blob** (images).

## Features
- Thin minimal storefront, 7 categories, EGP pricing, out-of-stock grey layer (no stock counts).
- Checkout with **Cash on Delivery** and **InstaPay** (optional receipt upload).
- Shipping priced per governorate (27 places in 6 zones). Fee, delivery time and on/off are edited in the admin **Shipping** tab; free-shipping threshold is in Store Settings.
- Customer reviews with photos: buyers of delivered orders review a bag with their order number and phone, and each review shows only after approval in the admin **Reviews** tab.
- Owner dashboard at `/admin`: password + persistent rate limiting, multi-image upload with crop/resize and live storefront preview, 1-click stock toggle, orders, sales summary (sales, best-selling bags, top governorates, cancelled orders), customer review approval, editable contact/InstaPay/shipping/hero settings.

## Run locally (no keys needed)
```bash
npm install
npm run dev
```
Storefront: http://localhost:3000 — Admin: http://localhost:3000/admin  
Without Firebase keys it uses a local JSON file and `public/uploads` (demo mode only).

## Go live: Firebase + Vercel
1. **Firebase:** console.firebase.google.com -> create project -> **Firestore Database** (production mode).
2. Project settings -> **Service accounts** -> *Generate new private key*. Put the whole JSON on one line in `FIREBASE_SERVICE_ACCOUNT_JSON`.
3. (Optional) publish `firebase/firestore.rules` — it denies all direct client access; the server uses the Admin SDK.
4. **Vercel:** import the GitHub repo -> *Storage* tab -> **Create Blob store (Private)** and connect it (adds `BLOB_STORE_ID` and `BLOB_READ_WRITE_TOKEN`). Uploaded files are stored with `access: "private"` and served through `/api/media` (product & hero images are public; customer InstaPay receipts require admin login; review photos are public only once the review is approved).
5. Add `FIREBASE_SERVICE_ACCOUNT_JSON`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` in Vercel -> Settings -> Environment Variables, then redeploy.

## New order alerts (Telegram)
1. In Telegram, message **@BotFather**, send `/newbot`, and copy the token it gives you. The token is a password for the bot: don't share or commit it.
2. Vercel -> Settings -> Environment Variables: add `TELEGRAM_BOT_TOKEN` as **Sensitive**, for **Production** only, then redeploy.
3. Add the bot to the team's group, then connect the group in `/admin` -> **Store Settings** -> *Order alerts on Telegram*.

A failed alert never affects the order; the admin card shows the reason. The "open order" button in alerts needs `VERCEL_PROJECT_PRODUCTION_URL`, which Vercel sets itself. To use another channel, change `src/lib/order-alerts.ts`.

See `.env.example` for all variables. Collections are created automatically on first write: `products`, `orders`, `reviews`, `settings`, `admin_login_attempts`.
