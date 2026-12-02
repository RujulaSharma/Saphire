# Saphire API

Base URL in development: `http://localhost:4100/api`. The storefront proxies `/api` to this service, so browser requests stay same-origin. Swagger is available at `/api/docs`; machine-readable OpenAPI at `/api/openapi.json`.

JSON mutation requests must include `Content-Type: application/json` and `X-Saphire-Client: storefront`. Browser origins are checked against `FRONTEND_URL`. HTTP-only cookies hold the short-lived JWT and rotating opaque refresh token. Raw refresh/action tokens are never stored in PostgreSQL. Access tokens reference a revocable database session. All prices and totals are integer paise.

## Authentication

- `POST /auth/register`: `{ name, email, password, marketingOptIn? }`. Always assigns CUSTOMER. Passwords require 10–72 characters.
- `POST /auth/login`: `{ email, password }`; establishes cookies.
- `GET /auth/me`: safe profile or null. No password hash or raw credentials.
- `POST /auth/refresh`: consumes and rotates the refresh cookie.
- `POST /auth/logout`: revokes the current session and clears both cookies.
- `POST /auth/forgot-password`: `{ email }`; generic response and email outbox.
- `POST /auth/reset-password`: `{ token, password }`; single-use token, revokes sessions.
- `POST /auth/verify-email`: `{ token }`.
- `PATCH /auth/profile`: `{ name, phone?, marketingOptIn? }`.
- `POST /auth/change-password`: `{ currentPassword, password }`.
- `POST /auth/deletion-request`: records a request for staff review.

## Catalogue

`GET /products` accepts `q`, `category` (slug), `subcategory` (slug), `collection` (slug), `material` (name), `color`, `plating`, `gemstone`, `occasion`, `size`, `available=true`, `featured=true`, `rating`, `min`, `max`, `page`, `limit`. Prices in filters are paise. Maximum page size is 60.

Sorts: `featured`, `newest`, `bestselling`, `price-asc`, `price-desc`, `rating`. Responses contain `{ products, total, page, pages }`. Bestselling order uses real order quantities; highest-rated order and rating thresholds use approved reviews. An empty review history is not replaced with fabricated ratings.

- `GET /products/:slug`: product with material, images, variants, inventory and approved reviews.
- `POST /products/:id/reviews`: authenticated `{ rating: 1..5, title, body }`; moderation required. Verified purchase derives from delivered orders.
- `GET /categories`, `/collections`, `/filters`, `/content`.
- `GET /serviceability/:pin`: validated Indian PIN and configured blocked-PIN check; estimates are not carrier guarantees.

## Bag, account and support

- `GET /cart`: persisted customer or guest bag and server totals.
- `POST /cart/items`: `{ variantId, quantity: 1..10 }`; ignores client-supplied prices.
- `PATCH /cart/items/:id`: `{ quantity }`; scoped to current bag.
- `DELETE /cart/items/:id`.
- `POST /cart/quote`: `{ email?, coupon?, gift? }`.
- `GET /wishlist`, `POST /wishlist { productId }`, `DELETE /wishlist/:productId`: authenticated database wishlist.
- `GET /addresses`, `POST /addresses`, `PATCH /addresses/:id`, `DELETE /addresses/:id`: customer ownership enforced.
- `GET /notifications`, `PATCH /notifications/:id`: mark own notification read.
- `POST /support`: `{ email, subject, message }`.
- `POST /newsletter`: `{ email, consent: true }`.

An address contains `label` (Home/Work/Other), `fullName`, `phone` (10-digit Indian mobile), optional `alternatePhone`, `line1`, optional `line2`, optional `landmark`, `city`, `state`, six-digit `pinCode`, `country: "India"`, `isDefault`.

## Orders

```json
{
  "email": "customer@example.com",
  "address": {
    "label": "Home", "fullName": "Development Customer", "phone": "9000000000",
    "line1": "10 Test Road", "city": "New Delhi", "state": "Delhi",
    "pinCode": "110001", "country": "India", "isDefault": false
  },
  "method": "cod",
  "gift": false,
  "terms": true,
  "idempotencyKey": "a-client-generated-uuid"
}
```

`POST /orders` optionally accepts `billingAddress`, `coupon`, `giftMessage`. It reads the current persisted bag, revalidates prices, serviceability and stock, claims coupon usage, creates snapshots/history/payment/outbox and empties the bag in one serializable transaction. An idempotency key is scoped to the current shopper. Conditional inventory updates and SQL constraints prevent negative stock. Concurrent conflicts return 409 and can be retried with the same key.

- `GET /orders`: own authenticated orders.
- `GET /orders/:id`: own authenticated order or guest-cookie-scoped order.
- `GET /orders/:id/invoice`: downloadable HTML invoice, printable to PDF.
- `POST /orders/:id/cancel`: eligible owned orders only; stock restoration once.
- `POST /orders/:id/returns`: `{ reason }`; within 7 days of recorded delivery.
- `POST /orders/:id/reorder`: adds available variants to current bag.

## Administration

All `/admin` endpoints first require a staff role; each operation then checks a database permission. SUPER_ADMIN can access all sections. ADMIN manages catalogue, inventory, orders, customers, content, analytics, promotions, reviews and audit. INVENTORY_MANAGER has stock access only. ORDER_MANAGER has order, shipment, payment and return access. Public registration cannot assign these roles.

- `/admin/overview`: database metrics, last-30-day paid revenue, order counts and bestsellers.
- `/admin/products`: GET/POST; `/:id` PATCH/DELETE (archive); `/bulk` POST visibility updates.
- `/admin/products/import`: POST `{ csv }`; transactional update of up to 500 existing products. CSV columns: `sku,name,price_minor,published`. New products require the product editor so material, image and variant data are complete.
- `/admin/inventory`: GET including movements; `/:id/adjust` POST `{ delta, reason }`.
- `/admin/categories`, `/admin/collections`: GET/POST and `/:id` PATCH; categories have `/:id/subcategories` POST.
- `/admin/materials`: GET/POST.
- `/admin/orders`: GET with optional `q` and `status`; `/transitions` GET; `/:id/status` PATCH `{ status, note? }`; `/:id/shipment` POST `{ carrier, trackingNumber, trackingUrl? }`.
- `/admin/customers`: safe customer records; `/:id` PATCH `{ active }`; `/:id/orders` GET.
- `/admin/payments`: GET; `/:id/collection` POST `{ reference }` only for a delivered COD order, with staff audit record.
- `/admin/returns`: GET; `/:id` PATCH `{ status: APPROVED|REJECTED|RECEIVED }`. Received approved returns restore stock once.
- `/admin/coupons`: GET/POST and `/:id` PATCH. Percent, fixed and free-shipping types; min order, expiry, usage limit, first-order and optional category/product restriction.
- `/admin/reviews`: GET; `/:id` PATCH `{ approved }` or DELETE.
- `/admin/content`: GET; `/content/:key` PUT `{ value }` with shipping configuration additionally protected by settings permission.
- `/admin/banners`: POST; `/:id` PATCH/DELETE.
- `/admin/staff`: GET; `/:id/roles` PATCH `{ roles }`; own role changes prohibited.
- `/admin/support`: GET; `/:id` PATCH `{ status }`.
- `/admin/audit`, `/admin/emails`: GET; email list excludes message bodies/token URLs.
- `/admin/reports?period=day|week|month`: real paid sales, customer acquisition, repeat customers, coupon usage and inventory retail value.
- `/admin/export/orders|products|customers|inventory`: permission-scoped CSV exports, with spreadsheet formula escaping.
- `/admin/media/sign`: POST `{ resourceType: image|video }`; signed restricted Cloudinary upload; images limited to 10 MB, videos to 50 MB.
- `/admin/media`: DELETE `{ publicId, resourceType }`; limited to the `saphire/` asset folder.

Catalogue mutation responses invalidate optional Redis cache entries. Guest order access requires the original browser cookie. Authenticated customers cannot access another customer’s records, regardless of guessed IDs.

Errors use `{ error: "..." }`: 401 unauthenticated, 403 forbidden/CSRF, 404 missing, 409 uniqueness/concurrency conflict, 422 invalid input, 503 unconfigured optional service.
