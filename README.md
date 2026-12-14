<div align="center">

# AFUR Import PLC — Auto Glass Management System

**Complete shop management for a windshield business: POS, inventory, purchases, expenses, staff, shifts and analytics.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Visit_Site-2ea44f?style=for-the-badge&logo=googlechrome&logoColor=white)](https://afur-management-system.vercel.app)

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white) ![Render](https://img.shields.io/badge/Render-46E3B7?style=flat-square&logo=render&logoColor=white)

🔗 **Live:** [afur-management-system.vercel.app](https://afur-management-system.vercel.app)

</div>

---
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

---

## 👩‍💻 Author

**Riham Awol**: Full-Stack Developer

[![GitHub](https://img.shields.io/badge/GitHub-Riham--Awol-181717?style=flat-square&logo=github)](https://github.com/Riham-Awol) [![Portfolio](https://img.shields.io/badge/Portfolio-Visit-E11D48?style=flat-square&logo=googlechrome&logoColor=white)](https://portfolio-psi-five-pybfliaesh.vercel.app)
