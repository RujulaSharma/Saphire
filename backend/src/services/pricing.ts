import type { Prisma, PrismaClient } from "@prisma/client";
import { db } from "../db.js";
import { fail } from "../lib/http.js";
export type Tx = Prisma.TransactionClient | PrismaClient;
export type PricedItem = {
  quantity: number;
  variant: {
    price: number | null;
    product: {
      id: string;
      price: number;
      categoryId: string;
      published: boolean;
      deletedAt: Date | null;
    };
  };
};
export type ShippingSettings = {
  freeAbove: number;
  standard: number;
  giftPackaging: number;
  blockedPins: string[];
  codEnabled: boolean;
};
export async function shippingSettings(client: Tx = db) {
  const s = await client.siteSettings.findUnique({
    where: { key: "shipping" },
  });
  return (s?.value || {
    freeAbove: 299900,
    standard: 9900,
    giftPackaging: 19900,
    blockedPins: [],
    codEnabled: true,
  }) as ShippingSettings;
}
export async function calculateTotals(
  items: PricedItem[],
  options: { coupon?: string; email?: string; gift?: boolean },
  client: Tx = db,
) {
  const settings = await shippingSettings(client);
  const subtotal = items.reduce(
    (sum, item) =>
      sum + (item.variant.price ?? item.variant.product.price) * item.quantity,
    0,
  );
  let discount = 0,
    freeShipping = false,
    couponId: string | null = null;
  if (options.coupon) {
    const coupon = await client.coupon.findUnique({
      where: { code: options.coupon.trim().toUpperCase() },
    });
    if (
      !coupon ||
      !coupon.active ||
      coupon.expiresAt < new Date() ||
      coupon.usedCount >= coupon.usageLimit
    )
      fail(422, "This offer is invalid, expired or fully redeemed.");
    if (subtotal < coupon!.minOrder)
      fail(
        422,
        `This offer requires a minimum order of ₹${coupon!.minOrder / 100}.`,
      );
    if (coupon!.firstOrderOnly) {
      if (!options.email)
        fail(422, "Enter your email to validate this first-order offer.");
      if (
        await client.order.count({
          where: {
            email: options.email!.toLowerCase(),
            status: { not: "CANCELLED" },
          },
        })
      )
        fail(422, "This offer is for your first order only.");
    }
    const eligible = items.filter(
      (i) =>
        (!coupon!.categoryId ||
          i.variant.product.categoryId === coupon!.categoryId) &&
        (!coupon!.productId || i.variant.product.id === coupon!.productId),
    );
    const base = eligible.reduce(
      (sum, i) =>
        sum + (i.variant.price ?? i.variant.product.price) * i.quantity,
      0,
    );
    if (!base)
      fail(422, "This offer does not apply to the pieces in your bag.");
    freeShipping = coupon!.type === "FREE_SHIPPING";
    discount = freeShipping
      ? 0
      : coupon!.type === "PERCENT"
        ? Math.floor((base * coupon!.value) / 100)
        : coupon!.value;
    discount = Math.min(discount, base, coupon!.maxDiscount ?? base);
    couponId = coupon!.id;
  }
  const shipping =
    items.length && !freeShipping && subtotal - discount < settings.freeAbove
      ? settings.standard
      : 0;
  const giftPackaging =
    items.length && options.gift ? settings.giftPackaging : 0;
  const total = subtotal - discount + shipping + giftPackaging;
  // Prices are tax inclusive. This amount is disclosed, never added a second time.
  const tax = Math.round(((subtotal - discount) * 3) / 103);
  return { subtotal, discount, shipping, tax, giftPackaging, total, couponId };
}
