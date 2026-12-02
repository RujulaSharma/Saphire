import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { route, fail } from "../lib/http.js";
import { getCart, hash, userId } from "../middleware/auth.js";
import { calculateTotals, shippingSettings } from "../services/pricing.js";
import { paymentProvider } from "../services/payment.js";
import { cartInclude, addressSchema } from "./shopping.js";
import { orderInclude, changeOrderStatus } from "../services/orders.js";
import { queueEmail, escapeHtml } from "../services/email.js";
import { invalidateCatalog } from "../services/cache.js";
export const orderRouter = Router();
orderRouter.post(
  "/",
  route(async (req, res) => {
    const input = z
      .object({
        email: z
          .string()
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
        address: addressSchema,
        billingAddress: addressSchema.optional(),
        coupon: z.string().max(50).optional(),
        gift: z.boolean().default(false),
        giftMessage: z.string().max(300).optional(),
        method: z.enum(["cod", "development"]),
        terms: z.literal(true),
        idempotencyKey: z.string().uuid(),
      })
      .parse(req.body);
    const cart = await getCart(req, res);
    const key = hash(`${req.user?.id || cart.guestId}:${input.idempotencyKey}`);
    const prior = await db.order.findUnique({
      where: { idempotencyKey: key },
      include: orderInclude,
    });
    if (prior) {
      res.json(prior);
      return;
    }
    const order = await db.$transaction(
      async (tx) => {
        const full = await tx.cart.findUniqueOrThrow({
          where: { id: cart.id },
          include: cartInclude,
        });
        if (!full.items.length) fail(422, "Your bag is empty.");
        const settings = await shippingSettings(tx);
        if (settings.blockedPins.includes(input.address.pinCode))
          fail(422, "Delivery is currently unavailable to this PIN code.");
        if (input.method === "cod" && !settings.codEnabled)
          fail(422, "Cash on delivery is currently unavailable.");
        const totals = await calculateTotals(
          full.items,
          { coupon: input.coupon, email: input.email, gift: input.gift },
          tx,
        );
        const payment = await paymentProvider(input.method).create(
          totals.total,
        );
        for (const item of full.items) {
          if (!item.variant.product.published || item.variant.product.deletedAt)
            fail(422, `${item.variant.product.name} is unavailable.`);
          const updated = await tx.inventory.updateMany({
            where: {
              variantId: item.variantId,
              quantity: { gte: item.quantity },
            },
            data: { quantity: { decrement: item.quantity } },
          });
          if (!updated.count)
            fail(
              409,
              `${item.variant.product.name} has insufficient stock. Please update your bag.`,
            );
          const inv = await tx.inventory.findUniqueOrThrow({
            where: { variantId: item.variantId },
          });
          await tx.inventoryMovement.create({
            data: {
              inventoryId: inv.id,
              delta: -item.quantity,
              reason: `Checkout ${key.slice(0, 10)}`,
              actorId: req.user?.id,
            },
          });
        }
        if (totals.couponId) {
          const coupon = await tx.coupon.findUniqueOrThrow({
            where: { id: totals.couponId },
          });
          const updated = await tx.coupon.updateMany({
            where: {
              id: coupon.id,
              usedCount: { lt: coupon.usageLimit },
              active: true,
            },
            data: { usedCount: { increment: 1 } },
          });
          if (!updated.count)
            fail(409, "This offer has reached its usage limit.");
        }
        const { couponId, ...money } = totals;
        const result = await tx.order.create({
          data: {
            ...money,
            number: `SAP-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
            idempotencyKey: key,
            userId: req.user?.id,
            guestId: req.user ? null : cart.guestId,
            email: input.email,
            address: input.address,
            billingAddress: input.billingAddress || input.address,
            giftMessage: input.giftMessage,
            couponCode: input.coupon?.toUpperCase(),
            items: {
              create: full.items.map((item) => ({
                variantId: item.variantId,
                name: item.variant.product.name,
                sku: item.variant.sku,
                image: item.variant.product.images[0]?.url || "",
                size: item.variant.size,
                quantity: item.quantity,
                unitPrice: item.variant.price ?? item.variant.product.price,
              })),
            },
            history: {
              create: {
                status: "CONFIRMED",
                note:
                  input.method === "development"
                    ? "Development-only simulated payment; no money transferred."
                    : "Order received. Payment due on delivery.",
              },
            },
            payment: {
              create: {
                method: input.method,
                provider: input.method,
                amount: totals.total,
                status: payment.status,
                transactions: {
                  create: {
                    eventId: payment.reference,
                    status: payment.status,
                    payload: { simulated: input.method === "development" },
                  },
                },
              },
            },
            ...(couponId && {
              couponUsages: { create: { couponId, email: input.email } },
            }),
          },
          include: orderInclude,
        });
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        if (req.user)
          await tx.notification.create({
            data: {
              userId: req.user.id,
              title: "Your order is confirmed",
              body: `Thank you for choosing Saphire. Your order number is ${result.number}.`,
            },
          });
        // Transactional outbox: order creation and confirmation email commit together.
        await tx.emailEvent.create({
          data: {
            to: input.email,
            subject: `Saphire order ${result.number} confirmed`,
            html: `<div style="font-family:Georgia;padding:32px;background:#faf8f3"><h1>SAPHIRE</h1><h2>Your order is confirmed</h2><p>${escapeHtml(result.number)}</p><p>Total: INR ${(result.total / 100).toFixed(2)}</p><p>${input.method === "development" ? "Development simulation. No money was transferred." : "Payment due on delivery."}</p></div>`,
          },
        });
        return result;
      },
      { isolationLevel: "Serializable", timeout: 15000 },
    );
    await invalidateCatalog();
    res.status(201).json(order);
  }),
);
orderRouter.get(
  "/",
  route(async (req, res) =>
    res.json(
      await db.order.findMany({
        where: { userId: userId(req) },
        include: orderInclude,
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ),
  ),
);
orderRouter.get(
  "/:id",
  route(async (req, res) => {
    const order = await db.order.findFirst({
      where: {
        id: req.params.id,
        ...(req.user
          ? { userId: req.user.id }
          : { guestId: req.cookies.saphire_guest || "no-guest" }),
      },
      include: orderInclude,
    });
    if (!order) fail(404, "Order not found.");
    res.json(order);
  }),
);
orderRouter.post(
  "/:id/cancel",
  route(async (req, res) => {
    const id = userId(req);
    const order = await db.order.findFirst({
      where: { id: req.params.id, userId: id },
    });
    if (!order) fail(404, "Order not found.");
    if (
      !["PENDING", "CONFIRMED", "PROCESSING", "PACKED"].includes(order!.status)
    )
      fail(422, "This order can no longer be cancelled. Please contact us.");
    const updated = await changeOrderStatus(
      order!.id,
      "CANCELLED",
      id,
      "Cancelled by customer",
    );
    await queueEmail(
      updated.email,
      `Order ${updated.number} cancelled`,
      "<p>Your cancellation has been recorded. Any eligible refund will be reviewed.</p>",
    );
    await invalidateCatalog();
    res.json(updated);
  }),
);
orderRouter.post(
  "/:id/returns",
  route(async (req, res) => {
    const id = userId(req);
    const { reason } = z
      .object({ reason: z.string().trim().min(10).max(1000) })
      .parse(req.body);
    await db.$transaction(
      async (tx) => {
        const order = await tx.order.findFirst({
          where: { id: req.params.id, userId: id },
          include: { history: true },
        });
        if (!order) fail(404, "Order not found.");
        const deliveredAt = order!.history.find(
          (h) => h.status === "DELIVERED",
        )?.createdAt;
        if (
          order!.status !== "DELIVERED" ||
          !deliveredAt ||
          Date.now() - deliveredAt.getTime() > 7 * 86400000
        )
          fail(422, "Returns are available within 7 days of delivery.");
        await tx.returnRequest.create({ data: { orderId: order!.id, reason } });
        await tx.order.update({
          where: { id: order!.id },
          data: {
            status: "RETURN_REQUESTED",
            history: {
              create: {
                status: "RETURN_REQUESTED",
                note: "Customer requested a return",
              },
            },
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    res
      .status(201)
      .json({ message: "Your return request is awaiting review." });
  }),
);
orderRouter.post(
  "/:id/reorder",
  route(async (req, res) => {
    const id = userId(req);
    const cart = await getCart(req, res);
    const order = await db.order.findFirst({
      where: { id: req.params.id, userId: id },
      include: { items: true },
    });
    if (!order) fail(404, "Order not found.");
    const result = await db.$transaction(async (tx) => {
      let added = 0;
      for (const item of order!.items) {
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
          include: { inventory: true, product: true },
        });
        if (!variant?.product.published || variant.product.deletedAt) continue;
        const existing = await tx.cartItem.findUnique({
          where: {
            cartId_variantId: { cartId: cart.id, variantId: item.variantId },
          },
        });
        const quantity = Math.min(
          10,
          variant.inventory?.quantity || 0,
          (existing?.quantity || 0) + item.quantity,
        );
        if (quantity > 0) {
          await tx.cartItem.upsert({
            where: {
              cartId_variantId: { cartId: cart.id, variantId: item.variantId },
            },
            create: { cartId: cart.id, variantId: item.variantId, quantity },
            update: { quantity },
          });
          added++;
        }
      }
      return added;
    });
    res.json({ message: `Added ${result} available pieces to your bag.` });
  }),
);
orderRouter.get(
  "/:id/invoice",
  route(async (req, res) => {
    const order = await db.order.findFirst({
      where: {
        id: req.params.id,
        ...(req.user
          ? { userId: req.user.id }
          : { guestId: req.cookies.saphire_guest || "no-guest" }),
      },
      include: orderInclude,
    });
    if (!order) fail(404, "Order not found.");
    res
      .type("html")
      .setHeader(
        "Content-Disposition",
        `attachment; filename="${order!.number}-invoice.html"`,
      );
    const address = order!.address as {
      fullName: string;
      line1: string;
      city: string;
      pinCode: string;
    };
    res.send(
      `<!doctype html><html><head><meta charset="utf-8"><title>${order!.number} invoice</title><style>body{font:16px Georgia;max-width:800px;margin:60px auto;color:#12372a}h1{letter-spacing:10px}table{width:100%;border-collapse:collapse}td,th{padding:16px;text-align:left;border-bottom:1px solid #ddd}@media print{button{display:none}}</style></head><body><h1>SAPHIRE</h1><h2>Order invoice ${order!.number}</h2><p>${escapeHtml(address.fullName)}<br>${escapeHtml(address.line1)}<br>${escapeHtml(address.city)} ${escapeHtml(address.pinCode)}</p><table><tr><th>Piece</th><th>Qty</th><th>Amount (INR)</th></tr>${order!.items.map((i) => `<tr><td>${escapeHtml(i.name)} · ${escapeHtml(i.size)}</td><td>${i.quantity}</td><td>${((i.unitPrice * i.quantity) / 100).toFixed(2)}</td></tr>`).join("")}</table><p>Discount: INR ${(order!.discount / 100).toFixed(2)}</p><p>Shipping: INR ${(order!.shipping / 100).toFixed(2)}</p><p>Gift packaging: INR ${(order!.giftPackaging / 100).toFixed(2)}</p><h2>Total: INR ${(order!.total / 100).toFixed(2)}</h2><p>Includes tax: INR ${(order!.tax / 100).toFixed(2)}</p><p>Payment: ${escapeHtml(order!.payment?.status || "PENDING")} · ${escapeHtml(order!.payment?.method || "")}</p>${order!.payment?.provider === "development" ? "<strong>DEVELOPMENT SIMULATION — no payment collected.</strong>" : ""}<p>Save as PDF using your browser’s Print menu.</p></body></html>`,
    );
  }),
);
