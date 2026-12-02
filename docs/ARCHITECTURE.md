# SAPHIRE architecture and implementation roadmap

The design proposed before implementation separates an editorial Next.js storefront from a modular Express API. PostgreSQL is the source of truth. Prisma provides typed repositories and database transactions. External providers remain configurable adapters.

```mermaid
flowchart LR
  Browser[Customer or staff browser] --> Next[Next.js / React]
  Next -->|same-origin /api proxy| Express[Express / Zod / JWT / RBAC]
  Express --> Prisma[Prisma]
  Prisma --> Postgres[(PostgreSQL / Supabase)]
  Express -. optional .-> Redis[(Redis catalog cache)]
  Express --> Outbox[(Transactional email outbox)]
  Outbox -. SMTP configured .-> Mail[Nodemailer]
  Express -. signed uploads .-> Cloudinary[Cloudinary]
  Express --> Payment[Payment provider interface]
  Payment --> COD[Cash on delivery]
  Payment --> Dev[Development simulator]
  Payment -. future verified adapter .-> Razorpay[Razorpay]
```

## Folder structure

```text
frontend/src/
  app/                 App Router pages, metadata, sitemap, robots
  components/          Storefront, account, checkout and admin screens
  lib/                 API client, domain types, Zustand UI state
backend/
  prisma/
    schema.prisma      Normalized data model
    migrations/        Initial schema and SQL integrity constraints
    seed.ts            Idempotent development catalogue
  src/
    middleware/        Cookie sessions, CSRF, RBAC
    routes/            Authentication, catalog, shopping, orders, administration
    services/          Pricing, orders, payment interface, email, optional caching
    lib/               Errors and asynchronous HTTP handlers
  tests/               Supertest integration tests against real PostgreSQL
scripts/               Local PostgreSQL bootstrap and isolated test runner
tests/e2e/             Desktop and mobile Playwright tests
docs/                  Architecture, API, deployment and screenshots
```

## Database relationships

```mermaid
erDiagram
  User ||--o{ UserRole : has
  Role ||--o{ UserRole : grants
  Role }o--o{ Permission : permits
  User ||--o{ RefreshToken : sessions
  User ||--o{ ActionToken : verifies
  User ||--o{ Address : saves
  User ||--o| Cart : owns
  Cart ||--o{ CartItem : holds
  User ||--o| Wishlist : owns
  Wishlist ||--o{ WishlistItem : holds
  Product ||--o{ WishlistItem : saved
  Category ||--o{ Subcategory : groups
  Category ||--o{ Product : classifies
  Subcategory ||--o{ Product : refines
  Material ||--o{ Product : describes
  Gemstone ||--o{ Product : describes
  Product }o--o{ Collection : curated
  Product ||--o{ ProductImage : depicts
  Product ||--o{ ProductAttribute : specifies
  Product ||--o{ ProductVariant : offers
  ProductVariant ||--|| Inventory : stocks
  Inventory ||--o{ InventoryMovement : records
  ProductVariant ||--o{ CartItem : selected
  User ||--o{ Order : places
  Order ||--|{ OrderItem : snapshots
  ProductVariant ||--o{ OrderItem : purchased
  Order ||--o{ OrderStatusHistory : tracks
  Order ||--o| Payment : charges
  Payment ||--o{ PaymentTransaction : records
  Payment ||--o{ Refund : requests
  Order ||--o| Shipment : dispatches
  Order ||--o{ ReturnRequest : receives
  Coupon ||--o{ CouponUsage : redeems
  Order ||--o| CouponUsage : applies
  User ||--o{ Review : submits
  Product ||--o{ Review : receives
  User ||--o{ Notification : receives
  User ||--o{ SupportTicket : opens
```

Additional standalone models are Banner, SiteSettings, NewsletterSubscriber, AuditLog and EmailEvent. Guest carts use an opaque, server-issued HTTP-only cookie. Guest orders are scoped to that cookie. Monetary fields are integer paise, never floating-point prices. Existing order line names, SKUs, sizes, images and prices are snapshots.

## Implementation roadmap

1. Establish workspace, environment bootstrap, brand tokens and responsive layout.
2. Model PostgreSQL relations, add migrations, integrity constraints and seed catalogue.
3. Connect homepage, database catalogue filters, search, collections and product details.
4. Add customer-only registration, hashed passwords, cookie sessions, rotation, verification/reset outbox and ownership checks.
5. Add staff workspace, catalogue editing, signed Cloudinary upload adapter and role checks.
6. Connect persistent cart, account wishlist, guest-cart merging and address management.
7. Implement serializable checkout, conditional stock deduction, order snapshots, status history and idempotency.
8. Add transactional coupon redemption, shipping, serviceability and gift packaging.
9. Add submitted-review moderation, actual-store analytics, content editing, support and CSV reports.
10. Implement COD and explicit development payment adapters; leave Razorpay unavailable until verification is implemented.
11. Run permission, transaction, rollback, concurrency, responsive browser, type and build checks.
12. Supply Docker, GitHub Actions and environment/deployment documentation.

Provider-dependent acceptance checks (SMTP delivery, Cloudinary upload and Supabase deployment) require real account configuration. See README for remaining production work; a local test pass is not a live-services certification.
