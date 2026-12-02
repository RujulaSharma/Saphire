import { test, after } from "node:test";
import "./address-schema.test.js";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";
import { db } from "../src/db.js";
import { hash } from "../src/middleware/auth.js";
const client = request.agent(app),
  second = request.agent(app),
  admin = request.agent(app),
  guest = request.agent(app);
const header = { "X-Saphire-Client": "storefront" };
const address = {
  label: "Home",
  fullName: "Integration Test",
  phone: "9000000000",
  line1: "10 Test Avenue",
  city: "Test City",
  state: "Test State",
  pinCode: "110001",
  country: "India",
  isDefault: true,
};
let product: any,
  user: any,
  order: any,
  savedAddress: any,
  initialStock = 0;
after(async () => {
  await db.$disconnect();
});
test("registration never grants admin roles or exposes passwords", async () => {
  const r = await client
    .post("/api/auth/register")
    .set(header)
    .send({
      name: "Integration Customer",
      email: "commerce-test@example.test",
      password: "A-unique-test-password!2026",
      roles: ["SUPER_ADMIN"],
    })
    .expect(201);
  user = r.body;
  assert.deepEqual(
    user.roles.map((r: any) => r.role.name),
    ["CUSTOMER"],
  );
  assert.equal("passwordHash" in user, false);
  const stored = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.ok(stored.passwordHash.startsWith("$2"));
  assert.notEqual(stored.passwordHash, "A-unique-test-password!2026");
  await second
    .post("/api/auth/register")
    .set(header)
    .send({
      name: "Other Customer",
      email: "other-test@example.test",
      password: "Another-unique-test-password!2026",
    })
    .expect(201);
});
test("CSRF header and origin checks reject cross-site mutations", async () => {
  await client.post("/api/cart/items").send({}).expect(403);
  await client
    .post("/api/cart/items")
    .set(header)
    .set("Origin", "https://untrusted.example")
    .send({})
    .expect(403);
});
test("admin routes enforce roles and report real zero metrics", async () => {
  await client.get("/api/admin/overview").expect(403);
  await request(app).get("/api/admin/products").expect(401);
  await admin
    .post("/api/auth/login")
    .set(header)
    .send({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    })
    .expect(200);
  const r = await admin.get("/api/admin/overview").expect(200);
  assert.equal(r.body.orders, 0);
  assert.equal(r.body.revenue, 0);
  assert.equal(r.body.products, 16);
});
test("catalog queries filter, sort and paginate database products", async () => {
  const r = await client
    .get("/api/products?category=rings&sort=price-asc&limit=2")
    .expect(200);
  assert.ok(r.body.total >= 3);
  assert.equal(r.body.products.length, 2);
  assert.ok(r.body.products[0].price <= r.body.products[1].price);
  assert.equal(r.body.products[0].category.slug, "rings");
  const result = await client.get("/api/products?q=Aurelia").expect(200);
  product = result.body.products[0];
  assert.ok(product);
  initialStock = product.variants[0].inventory.quantity;
  await client.get("/api/products?sort=rating").expect(200);
  await client.get("/api/products?sort=bestselling").expect(200);
});
test("address reads and writes are scoped to the customer", async () => {
  const r = await client
    .post("/api/addresses")
    .set(header)
    .send(address)
    .expect(201);
  savedAddress = r.body;
  await second
    .patch(`/api/addresses/${savedAddress.id}`)
    .set(header)
    .send({ city: "Tampered" })
    .expect(404);
  await second
    .delete(`/api/addresses/${savedAddress.id}`)
    .set(header)
    .expect(200);
  const remaining = await client.get("/api/addresses").expect(200);
  assert.equal(remaining.body.length, 1);
  assert.equal(remaining.body[0].city, "Test City");
});
test("wishlist persists and submitted reviews await moderation", async () => {
  await client
    .post("/api/wishlist")
    .set(header)
    .send({ productId: product.id })
    .expect(201);
  const r = await client.get("/api/wishlist").expect(200);
  assert.equal(r.body.length, 1);
  await client
    .post(`/api/products/${product.id}/reviews`)
    .set(header)
    .send({
      rating: 5,
      title: "Integration test review",
      body: "A test submission to verify moderation.",
    })
    .expect(201);
  const p = await client.get(`/api/products/${product.slug}`).expect(200);
  assert.equal(p.body.reviews.length, 0);
  const review = await db.review.findUniqueOrThrow({
    where: { userId_productId: { userId: user.id, productId: product.id } },
  });
  assert.equal(review.verifiedPurchase, false);
});
test("cart validates quantities and ignores frontend price tampering", async () => {
  await client
    .post("/api/cart/items")
    .set(header)
    .send({ variantId: product.variants[0].id, quantity: 99 })
    .expect(422);
  const added = await client
    .post("/api/cart/items")
    .set(header)
    .send({ variantId: product.variants[0].id, quantity: 2, price: 1 })
    .expect(201);
  assert.equal(added.body.items[0].quantity, 2);
  assert.equal(added.body.totals.subtotal, 2 * product.price);
  const r = await client.get("/api/cart").expect(200);
  assert.equal(r.body.totals.subtotal, 2 * product.price);
  await client
    .post("/api/cart/quote")
    .set(header)
    .send({ coupon: "INVALID_CODE", email: user.email })
    .expect(422);
});
test("checkout snapshots prices, decrements stock and prevents duplicates", async () => {
  const input = {
    email: user.email,
    address: { ...address, alternatePhone: null, line2: null, landmark: null },
    billingAddress: { ...address, alternatePhone: null, line2: null, landmark: null },
    method: "development",
    terms: true,
    idempotencyKey: crypto.randomUUID(),
    total: 1,
    coupon: "WELCOME10",
  };
  const r = await client
    .post("/api/orders")
    .set(header)
    .send(input)
    .expect(201);
  order = r.body;
  assert.equal(order.subtotal, 2 * product.price);
  assert.equal(
    order.discount,
    Math.min(Math.floor(2 * product.price * 0.1), 100000),
  );
  assert.equal(order.payment.status, "PAID");
  assert.equal(order.payment.provider, "development");
  assert.equal(
    (
      await db.inventory.findUniqueOrThrow({
        where: { variantId: product.variants[0].id },
      })
    ).quantity,
    initialStock - 2,
  );
  const duplicate = await client
    .post("/api/orders")
    .set(header)
    .send(input)
    .expect(200);
  assert.equal(duplicate.body.id, order.id);
  assert.equal(
    (await client.get("/api/cart").expect(200)).body.items.length,
    0,
  );
  assert.equal(await db.order.count(), 1);
  assert.equal(
    await db.emailEvent.count({
      where: { subject: { contains: order.number } },
    }),
    1,
  );
});
test("order ownership and cancellation restore stock only once", async () => {
  await second.get(`/api/orders/${order.id}`).expect(404);
  await second
    .post(`/api/orders/${order.id}/cancel`)
    .set(header)
    .send({})
    .expect(404);
  await client
    .post(`/api/orders/${order.id}/cancel`)
    .set(header)
    .send({})
    .expect(200);
  await client
    .post(`/api/orders/${order.id}/cancel`)
    .set(header)
    .send({})
    .expect(422);
  assert.equal(
    (
      await db.inventory.findUniqueOrThrow({
        where: { variantId: product.variants[0].id },
      })
    ).quantity,
    initialStock,
  );
  assert.equal(
    await db.refund.count({ where: { payment: { orderId: order.id } } }),
    1,
  );
});
test("concurrent checkouts cannot oversell the final unit", async () => {
  const variantId = product.variants[0].id;
  await db.inventory.update({ where: { variantId }, data: { quantity: 1 } });
  const a = request.agent(app),
    b = request.agent(app);
  for (const agent of [a, b])
    await agent
      .post("/api/cart/items")
      .set(header)
      .send({ variantId, quantity: 1 })
      .expect(201);
  const input = {
    email: "guest-stock@example.test",
    address,
    method: "cod",
    terms: true,
  };
  const results = await Promise.all([
    a
      .post("/api/orders")
      .set(header)
      .send({ ...input, idempotencyKey: crypto.randomUUID() }),
    b
      .post("/api/orders")
      .set(header)
      .send({ ...input, idempotencyKey: crypto.randomUUID() }),
  ]);
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  assert.equal(results.filter((r) => r.status === 409).length, 1);
  assert.equal(
    (await db.inventory.findUniqueOrThrow({ where: { variantId } })).quantity,
    0,
  );
  const winner = results.find((r) => r.status === 201)!;
  await request(app).get(`/api/orders/${winner.body.id}`).expect(404);
});
test("failed multi-item checkout rolls back all stock changes", async () => {
  const products = await db.product.findMany({
    where: { id: { not: product.id } },
    take: 2,
    include: { variants: { include: { inventory: true } } },
  });
  const a = products[0].variants[0],
    b = products[1].variants[0];
  await guest
    .post("/api/cart/items")
    .set(header)
    .send({ variantId: a.id, quantity: 1 })
    .expect(201);
  await guest
    .post("/api/cart/items")
    .set(header)
    .send({ variantId: b.id, quantity: 1 })
    .expect(201);
  await db.inventory.update({
    where: { variantId: b.id },
    data: { quantity: 0 },
  });
  const count = await db.order.count();
  await guest
    .post("/api/orders")
    .set(header)
    .send({
      email: "rollback@example.test",
      address,
      method: "cod",
      terms: true,
      idempotencyKey: crypto.randomUUID(),
    })
    .expect(409);
  assert.equal(await db.order.count(), count);
  assert.equal(
    (await db.inventory.findUniqueOrThrow({ where: { variantId: a.id } }))
      .quantity,
    a.inventory!.quantity,
  );
});
test("refresh tokens rotate, remain hashed, and cannot be replayed", async () => {
  const r = await request(app)
    .post("/api/auth/login")
    .set(header)
    .send({ email: user.email, password: "A-unique-test-password!2026" })
    .expect(200);
  const cookies = r.headers["set-cookie"] as unknown as string[];
  const cookie = cookies
    .find((c) => c.startsWith("saphire_refresh="))!
    .split(";")[0];
  await request(app)
    .post("/api/auth/refresh")
    .set(header)
    .set("Cookie", cookie)
    .send({})
    .expect(200);
  await request(app)
    .post("/api/auth/refresh")
    .set(header)
    .set("Cookie", cookie)
    .send({})
    .expect(401);
  const raw = cookie.split("=")[1];
  assert.ok(
    await db.refreshToken.findUnique({ where: { tokenHash: hash(raw) } }),
  );
  assert.equal(await db.refreshToken.count({ where: { tokenHash: raw } }), 0);
});
test("inventory managers cannot access customer data or escalate roles", async () => {
  const role = await db.role.findUniqueOrThrow({
    where: { name: "INVENTORY_MANAGER" },
  });
  const target = await db.user.findUniqueOrThrow({
    where: { email: "other-test@example.test" },
  });
  await db.userRole.deleteMany({ where: { userId: target.id } });
  await db.userRole.create({ data: { userId: target.id, roleId: role.id } });
  await second.get("/api/admin/inventory").expect(200);
  await second.get("/api/admin/customers").expect(403);
  await second.get("/api/admin/products").expect(403);
  await second
    .patch(`/api/admin/staff/${user.id}/roles`)
    .set(header)
    .send({ roles: ["SUPER_ADMIN"] })
    .expect(403);
});
test("inventory constraints and analytics remain consistent after transactions", async () => {
  const inventory = await db.inventory.findUniqueOrThrow({
    where: { variantId: product.variants[0].id },
  });
  await admin
    .post(`/api/admin/inventory/${inventory.id}/adjust`)
    .set(header)
    .send({ delta: -1, reason: "Test invalid negative inventory" })
    .expect(422);
  await admin.get("/api/admin/reports?period=month").expect(200);
  const r = await admin.get("/api/admin/overview").expect(200);
  assert.equal(r.body.orders, 2);
  assert.equal(r.body.revenue, 0);
});
