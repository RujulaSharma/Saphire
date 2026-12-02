# SAPHIRE

**Timeless Elegance. Distinctly Yours.**

A full-stack luxury jewellery and accessories commerce application for **saphire.cv**, engineered with a **Next.js 16** editorial storefront and a separate **Express + TypeScript + Prisma** API backed by **PostgreSQL**. The visual system pairs warm ivory (`#faf8f3`), charcoal (`#1c1c1c`), champagne gold (`#b89b72`), and deep emerald (`#12372a`) with *Cormorant Garamond* and *DM Sans*.

---

## Table of contents

- [Visual showcase](#visual-showcase)
- [Architecture](#architecture)
- [Key capabilities](#key-capabilities)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Run locally](#run-locally)
- [Environment configuration](#environment-configuration)
- [Migrations and seed data](#migrations-and-seed-data)
- [Testing and quality checks](#testing-and-quality-checks)
- [Docker and deployment](#docker-and-deployment)
- [Payments and production boundaries](#payments-and-production-boundaries)
- [Documentation and API references](#documentation-and-api-references)
- [Asset licensing](#asset-licensing)

---

## Visual showcase

### Storefront (Desktop & Mobile)

| Desktop Storefront | Mobile Storefront |
| :---: | :---: |
| ![Saphire desktop homepage](docs/screenshots/home-desktop.png) | ![Saphire mobile homepage](docs/screenshots/home-mobile.png) |

### Staff Workspace (`/admin`)

| Desktop Admin Dashboard | Mobile Admin Dashboard |
| :---: | :---: |
| ![Saphire desktop admin dashboard](docs/screenshots/admin-desktop.png) | ![Saphire mobile admin dashboard](docs/screenshots/admin-mobile.png) |

---

## Architecture

The frontend and backend run as separate services in a single npm workspace (`frontend` and `backend`). Browser requests stay same-origin via Next.js `/api/*` rewrites (`API_ORIGIN`), while PostgreSQL serves as the transactional source of truth.

```mermaid
flowchart LR
  Browser[Customer or Staff Browser] --> Next[Next.js 16 Storefront & Proxy]
  Next -->|same-origin /api rewrite| Express[Express API · Zod · JWT · RBAC]
  Express --> Prisma[Prisma 6 ORM]
  Prisma --> Postgres[(PostgreSQL / Supabase)]
  Express -. optional .-> Redis[(Redis Catalogue Cache)]
  Express --> Outbox[(Transactional Email Outbox)]
  Outbox -. SMTP configured .-> Mail[Nodemailer]
  Express -. signed uploads .-> Cloudinary[Cloudinary]
  Express --> Payment[Payment Provider Interface]
  Payment --> COD[Cash on Delivery]
  Payment --> Dev[Development Simulator]
  Payment -. future verified adapter .-> Razorpay[Razorpay]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full ER diagram (40 Prisma models) and implementation roadmap.

---

## Key capabilities

### Storefront experience
- **Editorial & Discovery:** Campaign homepage, sticky header, category mega menu, responsive mobile drawer, curated collection pages, size/care/gifting guides, and policy pages.
- **Database-Driven Catalogue:** Full-text search suggestions and multi-faceted filtering across category, subcategory, material, gemstone, colour, plating, occasion, collection, size, availability, rating, and price range (in paise), with six sort modes (`featured`, `newest`, `bestselling`, `price-asc`, `price-desc`, `rating`), pagination, and grid/list layouts.
- **Product Detail & Bag:** Quick view, size/variant selection, enlarged gallery/video viewer, disclosed materials & care instructions, Indian PIN serviceability check (`/api/serviceability/:pin`), persisted guest/member shopping bags, guest bag merging on login, and authenticated account wishlists.
- **Checkout & Post-Purchase:** Multi-step checkout for guests and signed-in customers (contact, shipping/billing addresses, delivery, optional gift packaging & message, payment method, coupon validation, review, and confirmation), order snapshots, status timelines, shipment tracking, downloadable printable HTML invoices, self-service cancellation, return requests (within 7 days of delivery), and one-click reordering.
- **Authentic Social Proof & SEO:** Moderated customer reviews with verified-delivered-purchase detection (zero fabricated ratings or testimonials), newsletter consent, support tickets, canonical URLs, JSON-LD product metadata, dynamic `sitemap.ts`, and `robots.ts`.

### Customer accounts & security
- Registration (always scoped to `CUSTOMER`), sign-in/out, profile updates, notification preferences, saved Indian addresses, order history, password changes, verification/reset outbox flows, and account-deletion requests.
- Passwords hashed with `bcryptjs`; refresh and single-use action tokens stored only as SHA-256 hashes.
- HTTP-only `SameSite=Lax` cookies (`Secure` in production) carrying a 15-minute `HS256` JWT linked to a revocable `RefreshToken` session and rotating 30-day refresh cookie.
- Mutations require `Content-Type: application/json`, `X-Saphire-Client: storefront`, and trusted browser `Origin` validation against `FRONTEND_URL`. Customer ownership is enforced server-side on every account, address, wishlist, notification, and order route.

### Enterprise staff workspace (`/admin`)
- Separate staff portal governed by database-backed roles (`SUPER_ADMIN`, `ADMIN`, `INVENTORY_MANAGER`, `ORDER_MANAGER`) and 11 granular permissions (`products`, `inventory`, `orders`, `customers`, `content`, `analytics`, `promotions`, `reviews`, `staff`, `settings`, `audit`).
- **Operations & Merchandising:** Live overview metrics, product CRUD/archiving, bulk visibility actions, existing-SKU CSV updates, variants, stock adjustments with movement audit trails, categories/subcategories, and collections.
- **Fulfilment & Finance:** Validated order status transitions, shipment carrier/tracking records, customer directory/status management, COD payment collection verification, refund tracking, return approvals (single stock restoration on `RECEIVED`), coupon management, and review moderation.
- **Content, Support & Reporting:** Homepage/editorial/shipping configuration, banners, support ticket resolution, staff role assignment, audit logs, email outbox monitoring, signed Cloudinary media uploads, sales/customer/coupon/inventory reports (printable to PDF), and formula-escaped CSV exports.

### Transactional order integrity
- Checkout executes inside **serializable PostgreSQL transactions** with conditional inventory deductions (`quantity >= requested`), server-computed integer **paise** totals, atomic coupon usage claims, and shopper-scoped **idempotency keys**.
- Database-level SQL `CHECK` constraints enforce nonnegative inventory and prices, valid cart/order quantities, 1–5 review ratings, coupon limits, and exact order total equations (`202611280002_integrity_constraints`).
- Cancellations and received returns restore stock exactly once; confirmation, verification, and reset emails are queued via a transactional `EmailEvent` outbox.

---

## Tech stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, Zustand, TanStack Query, React Hook Form, Zod, Lucide |
| **Backend API** | Node.js 24, Express 4, TypeScript, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `express-rate-limit`, `pino-http`, Swagger UI / OpenAPI 3 |
| **Database & ORM** | PostgreSQL 17/18, Prisma 6 (40 normalized models + raw SQL integrity constraints) |
| **Optional Providers** | Redis (`ioredis` catalogue cache), Cloudinary (signed direct uploads), Nodemailer (SMTP outbox worker) |
| **Testing & Tooling** | Node test runner + Supertest (isolated schema integration tests), Playwright (desktop & mobile E2E), Docker, GitHub Actions |

---

## Project structure

```text
saphire/
├── .github/workflows/ci.yml       # CI pipeline: migrate, seed, typecheck, integration tests, audit, build, Playwright E2E
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # 40 PostgreSQL models & enums
│   │   ├── migrations/            # Schema & SQL CHECK integrity migrations
│   │   └── seed.ts                # Idempotent development catalogue, RBAC & bootstrap admin
│   ├── src/
│   │   ├── lib/                   # ApiError & async route wrappers
│   │   ├── middleware/            # Cookie session auth, refresh rotation & RBAC permissions
│   │   ├── routes/                # auth, catalog, shopping, orders, admin, reports
│   │   ├── services/              # pricing, order state machine, payment adapter, email outbox, Redis cache
│   │   ├── app.ts                 # Express app, security headers, CSRF/origin guard, Swagger
│   │   ├── config.ts              # Zod-validated environment configuration
│   │   ├── openapi.ts             # OpenAPI 3.0.3 specification
│   │   └── server.ts              # HTTP listener & 30s email outbox worker
│   └── tests/commerce.test.ts     # 14 Supertest integration tests
├── frontend/
│   ├── public/images/             # Local development product photography & sources.json
│   └── src/
│       ├── app/                   # Next.js App Router pages, admin catch-all, metadata, sitemap, robots
│       ├── components/            # Storefront, checkout, account & admin workspace UI
│       └── lib/                   # Same-origin API client, Zustand UI store & TypeScript types
├── scripts/                       # Local embedded PostgreSQL bootstrap, isolated test runner & asset scripts
├── tests/e2e/storefront.spec.ts   # Desktop & mobile Playwright regression suite
├── docs/                          # Architecture, API reference, deployment guide, Postman collection & screenshots
├── Dockerfile                     # Multi-stage production build (api & storefront targets)
├── docker-compose.yml             # Local/container orchestration (Postgres 17, Redis 7, migrate, api, storefront)
└── package.json                   # Root npm workspaces & orchestration scripts
```

---

## Run locally

Requires **Node.js 24** and **npm**. The local database helper uses `embedded-postgres`, works natively on Windows/macOS/Linux, and does **not** require Docker Desktop.

### 1. Install dependencies & bootstrap local config

```sh
npm ci          # or npm install
npm run setup:local
npm run db:generate
```

> `npm run setup:local` generates unique local PostgreSQL and administrator credentials inside ignored files (`.local/database.json`, `.local/admin.txt`, and `backend/.env`), preserving any existing `backend/.env`. No hardcoded or shared admin password is shipped.

### 2. Start PostgreSQL (Terminal 1)

```sh
npm run dev:database
```

Leave this terminal running. The embedded cluster persists in `.local/postgres` with explicit UTF-8 encoding (`127.0.0.1:55432`).

### 3. Migrate, seed, and launch services (Terminal 2)

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

### Local endpoints

| Service | URL |
| :--- | :--- |
| **Storefront** | [http://localhost:3000](http://localhost:3000) |
| **Staff Workspace** | [http://localhost:3000/admin](http://localhost:3000/admin) *(credentials in `.local/admin.txt`)* |
| **API Health** | [http://localhost:4100/api/health](http://localhost:4100/api/health) |
| **Swagger / OpenAPI** | [http://localhost:4100/api/docs](http://localhost:4100/api/docs) · `/api/openapi.json` |

---

## Environment configuration

Use [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) as templates (see also [docs/production-api.env.example](docs/production-api.env.example) and [docs/production-storefront.env.example](docs/production-storefront.env.example)).

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Backend | PostgreSQL/Supabase runtime connection string |
| `DIRECT_URL` | Backend | Direct/session PostgreSQL URL used by Prisma migrations |
| `JWT_SECRET` | Backend | Random signing key (minimum 32 characters) |
| `PORT` | Backend | API port (defaults to `4100`) |
| `NODE_ENV` | Both | `development`, `test`, or `production` |
| `FRONTEND_URL` | Backend | Exact allowed browser origin for CORS & CSRF (e.g. `https://saphire.cv`) |
| `ALLOW_DEV_PAYMENTS` | Backend | Enables simulated checkout in non-production (`production` always rejects it) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seed only | Bootstrap `SUPER_ADMIN` credentials (`ADMIN_PASSWORD` ≥ 12 chars) |
| `API_ORIGIN` | Frontend | Server-side proxy target for `/api/*` rewrites (defaults to `http://127.0.0.1:4100`) |
| `REDIS_URL` | Backend (opt.) | Optional Redis URL for 60s catalogue response caching |
| `CLOUDINARY_CLOUD_NAME`, `_API_KEY`, `_API_SECRET` | Backend (opt.) | Enables signed media uploads & folder-restricted deletion |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Backend (opt.) | Enables background email delivery from `EmailEvent` outbox |
| `RAZORPAY_KEY_ID`, `_KEY_SECRET`, `_WEBHOOK_SECRET` | Backend (future) | Reserved extension placeholders for future verified Razorpay integration |

---

## Migrations and seed data

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
```

- `backend/prisma/schema.prisma` is the authoritative schema; tracked SQL migrations add relational indexes and database `CHECK` constraints.
- The seed script is **idempotent**: it initializes permissions, roles, 9 top-level categories with subcategories, 8 collections, 8 materials, 4 gemstones, 16 illustrative products with variants and opening inventory, the `WELCOME10` first-order coupon, editorial/policy drafts, and the bootstrap `SUPER_ADMIN` user. It creates **zero** synthetic customer accounts, orders, reviews, or revenue.
- Do not use `prisma db push` against production; always generate and review tracked migrations.

---

## Testing and quality checks

### Typecheck, API integration suite, security audit & build

```sh
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

`npm test` executes `scripts/test-api.mjs`, which provisions a random isolated PostgreSQL schema (`saphire_test_<hex>`), applies all migrations and seeds it, runs **14 Supertest integration tests** in `backend/tests/commerce.test.ts`, and drops only that temporary schema afterward without touching development data. Coverage includes:
- Customer-only registration & password hiding
- CSRF header & `Origin` enforcement
- Role permissions & real zero-metric analytics
- Catalogue filtering, sorting & pagination
- Customer-scoped addresses & order ownership
- Wishlist persistence & unapproved review moderation
- Cart quantity caps & server-side price integrity
- Checkout price snapshots, `WELCOME10` coupon calculation, idempotency & outbox creation
- Single stock restoration on cancellation & refund creation
- Concurrent checkout oversell protection & multi-item transaction rollback
- Rotating hashed refresh tokens & replay rejection
- Staff privilege escalation prevention & database inventory constraints

### End-to-end browser tests

With PostgreSQL and `npm run dev` running:

```sh
npm run test:e2e
```

On Windows, Playwright defaults to Microsoft Edge; for bundled Chromium, run `npx playwright install chromium` and set `E2E_CHANNEL=chromium`. Browser tests cover desktop & mobile homepage rendering, layout overflow checks, catalogue filtering, variant selection, bag drawer, multi-step checkout progression (stopping cleanly before order submission), search, and staff workspace login/metrics.

---

## Docker and deployment

### Docker Compose

Supply `POSTGRES_PASSWORD` (in your shell or an ignored root `.env`) and populate `backend/.env`, then build and run the full stack (`postgres`, `redis`, `migrate`, `api`, `storefront`):

```sh
docker compose up --build
```

For an initial development catalogue inside the containerized stack:

```sh
docker compose run --rm api npm run db:seed
```

### Cloud hosting & CI

- **CI Pipeline:** [.github/workflows/ci.yml](.github/workflows/ci.yml) runs `npm ci`, Prisma generation, migrations, seeding, `npm run typecheck`, `npm test`, `npm audit --omit=dev --audit-level=high`, `npm run build`, and Chromium Playwright E2E regression tests on every push and pull request.
- **Deployment Guides:** See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/render-settings.txt](docs/render-settings.txt) for Supabase PostgreSQL, Render Web Services, Docker, Redis/Cloudinary/Resend configuration, and `saphire.cv` DNS setup.

---

## Payments and production boundaries

- **Implemented Payment Methods:** **Cash on Delivery (COD)** (creates a `PENDING` payment until collected and verified by staff) and an explicit **development simulator** (automatically blocked in `NODE_ENV=production` or whenever `ALLOW_DEV_PAYMENTS !== "true"`).
- **Future Online Payments:** `backend/src/services/payment.ts` defines the provider interface, and `Payment`, `PaymentTransaction`, and `Refund` models persist payment lifecycle state. Live **Razorpay** checkout is intentionally unavailable until verified server-side order creation, HMAC signature verification, raw-body webhooks, idempotent event claiming, amount reconciliation, and pending inventory reservation expiry are implemented.
- **Pre-Launch Checklist:** This repository is a working local commerce application and not a live merchant deployment. Before accepting real orders, replace illustrative products, copy, and policy drafts; verify carrier serviceability; configure tax rates and legal merchant invoice details; set up backups, monitoring, proxy-aware rate limiting, distributed session/rate-limit stores, and a production mail worker strategy; and stage-test configured external services (Supabase, Cloudinary, SMTP, Redis).

---

## Documentation and API references

- [Architecture & ER Diagram](docs/ARCHITECTURE.md)
- [REST API Guide](docs/API.md)
- [Deployment Runbook](docs/DEPLOYMENT.md)
- [Render Configuration Checklist](docs/render-settings.txt)
- [Postman Collection](docs/postman.collection.json)

---

## Asset licensing

Development photographs are stored locally in `frontend/public/images` for reliable rendering. Original Unsplash URLs and license references are documented in [frontend/public/images/sources.json](frontend/public/images/sources.json) and `backend/prisma/seed.ts`. Review and replace illustrative product photos with merchant-licensed, SKU-specific photography before commercial launch. Typefaces are served via Google Fonts (*Cormorant Garamond* and *DM Sans*), and interface icons are provided by Lucide.
