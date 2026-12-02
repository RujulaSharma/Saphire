# Deployment guide

The requested Next.js + Express + Prisma + PostgreSQL architecture runs in Node containers or separate Node hosts. It is not packaged as a static site. No account credentials or domain ownership have been supplied, so no live deployment or domain attachment has been performed.

## Supabase PostgreSQL

Create a Supabase project and copy its PostgreSQL connection strings into `backend/.env` or your host’s secret store. Use a Prisma-compatible pooled endpoint for `DATABASE_URL` and a direct/session endpoint for `DIRECT_URL` migrations. Use TLS as required by your Supabase connection settings. Do not expose a privileged connection string to `NEXT_PUBLIC_*` variables or browser code.

Run `npm run db:generate`, then `npm run db:migrate`. Development seeding is optional and intentionally creates a catalogue, not pretend sales or reviews. Set a unique `ADMIN_EMAIL` and `ADMIN_PASSWORD` when running a seed. Never reuse development accounts in production.

## Node hosting

1. Set `JWT_SECRET` to a generated value of at least 32 characters; `NODE_ENV=production`; `ALLOW_DEV_PAYMENTS=false`; `FRONTEND_URL=https://saphire.cv`; `PORT=4100`.
2. Configure `DATABASE_URL`, `DIRECT_URL`, optional `REDIS_URL`, Cloudinary and SMTP environment values.
3. Install with `npm ci` and generate Prisma. Run migrations as a release step before starting the API.
4. Set the frontend build/runtime `API_ORIGIN` to the API host or container address. Build with `npm run build`.
5. Start `npm run start -w backend` and `npm run start -w frontend`. Proxy the domain to the Next.js service. Keep the database and API private when using the same-origin proxy.
6. Configure HTTPS through your host, verify secure cookies and exact `FRONTEND_URL`, then run a real staging purchase and stock/cancellation test.
7. Point DNS for `saphire.cv` to the selected host only after verifying domain ownership. Canonical metadata already targets this domain.

Examples of compatible arrangements: a Node/container platform for both services, or Next.js on a frontend host with Express on a separate Node host and PostgreSQL on Supabase. Raw PostgreSQL connections and the Express process require suitable server hosting.

## Docker

Set `POSTGRES_PASSWORD` in your shell or an ignored root `.env`; populate `backend/.env` using `.env.example` as a reference. Run `docker compose up --build`. A dedicated migration service runs before the API. PostgreSQL and Redis have internal network access only; port 3000 exposes the storefront. Production mode always disables the simulator.

For an initial development catalogue inside this stack, run `docker compose run --rm api npm run db:seed`; supply explicit development admin credentials. Do not seed mock products into an established live shop.

## Email, media and cache

Without SMTP, emails are queued in PostgreSQL and not delivered. With SMTP configured, the API worker sends queued events every 30 seconds with stable message IDs. Review delivery, retries, SPF/DKIM and sender configuration on staging. The outbox uses QUEUED/SENDING/SENT states; operational recovery of stuck SENDING records and delivery observability need a production worker strategy.

Cloudinary uploads require cloud name, API key and secret. The browser obtains a short-lived signature from the protected API and uploads directly; never send the API secret to the client. Validate upload/deletion against your Cloudinary account before launch.

Redis is optional. An unavailable Redis service does not prevent catalogue access. The implementation caches public catalogue responses for 60 seconds and invalidates them after stock/catalogue changes. Configure authenticated Redis access and persistence on your host.

## Razorpay readiness

`backend/src/services/payment.ts` defines the provider interface. `Payment`, `PaymentTransaction` (unique event ID) and `Refund` persist lifecycle data. COD is pending until collection is independently recorded by authorized staff. The development provider is forbidden in production.

To add Razorpay, implement server-side provider order creation, pending inventory reservation/expiry, browser checkout, HMAC signature verification over trusted identifiers, raw-body webhook verification, idempotent event claiming, amount/currency validation, reconciliation and verified refunds. Store keys in environment secrets. Mark paid only after verified server evidence. No card numbers, CVVs or UPI PINs belong in this database. The current app intentionally does not expose an unverified Razorpay payment method.

## Pre-launch work

Replace illustrative catalogue photos and descriptions with photographs and specifications for actual SKUs. Review policy text, delivery promises, tax rates, return eligibility and merchant details with the business. Configure carrier serviceability and tracking rather than relying solely on a blocked-PIN list. Add monitoring, backups, retention/deletion workflows, a robust mail worker, rate-limit/session stores suitable for multiple API replicas, and staging tests for every configured external provider.

The supplied GitHub workflow validates and builds changes; it does not deploy to an unspecified host. Add the host’s deploy step and account secrets after choosing the target.
