# AFUR Import PLC — Auto Glass Management System

Full shop management for a windshield business: POS, inventory, purchases, expenses,
customers, suppliers, staff, cash-drawer shifts, and analytics.

**Colors:** primary `#27384E` (navy) · accents `#9BB9C0` (mist) and `#D85229` (orange) + black & white.

## Login

Single hard-coded admin (change via env vars):

- Username: `afuradmin`
- Password: `Afur@2026`

## Features

- **POS / Checkout** — product search (code / name / vehicle / category), cart with quantities,
  per-line + order discounts, VAT 15% toggle, multiple payment methods (Cash, Card, Mobile Wallet,
  PayPal, Bank Transfer), **split payments**, **drafts**, **offline mode** (sales queue in the browser
  and sync automatically when back online), printable receipts + email receipt.
- **Sales** — every sale has a clickable **PAID (green) / UNPAID (red)** badge; record partial
  payments; void sales (stock returns automatically); drafts list.
- **Inventory** — windshield categories (Front, Rear, Side Left/Right front & rear, With Frame,
  Small Glass, Mica…), opening stock, low-stock alerts with reorder levels, manual stock
  adjustments, location transfers, and a full stock-movement audit trail per product.
- **Purchases** — purchase orders to suppliers; receiving a PO adds stock and updates cost price;
  direct "received now" purchases; supplier paid/unpaid tracking.
- **Expenses** — rent, utilities, wages, etc. with category filters.
- **Customers (CRM)** — profiles with full purchase history and top items bought.
- **Suppliers** — contact info, payment terms, purchase history per supplier.
- **Staff** — who sold what, monthly performance, commission calculation.
- **Cash drawer / shifts** — opening/closing cash, expected vs counted, difference.
- **Reports** — dashboard graphs, P&L (revenue / COGS / gross / net), sales trends by
  day/week/month, best sellers, slow movers, new vs returning customers, printable daily summary.

## Run locally

```bash
# 1. Backend (needs MongoDB running locally)
cd backend
npm install
cp .env.example .env        # edit if needed
npm run seed                # optional sample data
npm start                   # -> http://localhost:4000

# 2. Frontend
cd frontend
npm install
npm run dev                 # -> http://localhost:5180 (proxies /api to :4000)
```

## Deploy

### Backend → Render
1. Create a **MongoDB Atlas** free cluster, get the connection string.
2. New **Web Service** on Render, root directory `backend`, build `npm install`, start `npm start`.
3. Environment variables:
   - `MONGO_URI` — Atlas connection string
   - `JWT_SECRET` — long random string
   - `ADMIN_USERNAME` / `ADMIN_PASSWORD` — your login
   - `CORS_ORIGINS` — your Vercel URL, e.g. `https://afur.vercel.app`

### Frontend → Vercel
1. New project, root directory `frontend` (framework: Vite).
2. Environment variable: `VITE_API_URL` = your Render URL, e.g. `https://afur-api.onrender.com`.

That's it — `vercel.json` already handles SPA routing.
