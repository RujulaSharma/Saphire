import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { route, fail } from "../lib/http.js";
import { getCart, userId } from "../middleware/auth.js";
import { calculateTotals } from "../services/pricing.js";
import { productInclude } from "../services/catalog.js";
import { queueEmail } from "../services/email.js";
export const shoppingRouter = Router();
export const cartInclude = {
  items: {
    orderBy: { id: "asc" as const },
    include: {
      variant: {
        include: {
          inventory: true,
          product: {
            include: {
              images: { orderBy: { position: "asc" as const } },
              material: true,
            },
          },
        },
      },
    },
  },
} as const;
shoppingRouter.get(
  "/cart",
  route(async (req, res) => {
    const cart = await getCart(req, res);
    const result = await db.cart.findUniqueOrThrow({
      where: { id: cart.id },
      include: cartInclude,
    });
    res.json({ ...result, totals: await calculateTotals(result.items, {}) });
  }),
);
shoppingRouter.post(
  "/cart/items",
  route(async (req, res) => {
    const input = z
      .object({
        variantId: z.string().min(1),
        quantity: z.number().int().min(1).max(10).default(1),
      })
      .parse(req.body);
    const cart = await getCart(req, res);
    await db.$transaction(
      async (tx) => {
        const variant = await tx.productVariant.findUnique({
          where: { id: input.variantId },
          include: { inventory: true, product: true },
        });
        if (!variant?.product.published || variant.product.deletedAt)
          fail(404, "This piece is unavailable.");
        const current = await tx.cartItem.findUnique({
          where: {
            cartId_variantId: { cartId: cart.id, variantId: input.variantId },
          },
        });
        const quantity = (current?.quantity || 0) + input.quantity;
        if (quantity > 10 || quantity > (variant!.inventory?.quantity || 0))
          fail(422, "The requested quantity is unavailable.");
        await tx.cartItem.upsert({
          where: {
            cartId_variantId: { cartId: cart.id, variantId: input.variantId },
          },
          create: { cartId: cart.id, variantId: input.variantId, quantity },
          update: { quantity },
        });
      },
      { isolationLevel: "Serializable" },
    );
    const result = await db.cart.findUniqueOrThrow({
      where: { id: cart.id },
      include: cartInclude,
    });
    res.status(201).json({
      ...result,
      totals: await calculateTotals(result.items, {}),
    });
  }),
);
shoppingRouter.patch(
  "/cart/items/:id",
  route(async (req, res) => {
    const { quantity } = z
      .object({ quantity: z.number().int().min(1).max(10) })
      .parse(req.body);
    const cart = await getCart(req, res);
    const item = await db.cartItem.findFirst({
      where: { id: req.params.id, cartId: cart.id },
      include: { variant: { include: { inventory: true } } },
    });
    if (!item) fail(404, "Bag item not found.");
    if (quantity > (item!.variant.inventory?.quantity || 0))
      fail(422, "The requested quantity is unavailable.");
    await db.cartItem.update({ where: { id: item!.id }, data: { quantity } });
    res.json({ success: true });
  }),
);
shoppingRouter.delete(
  "/cart/items/:id",
  route(async (req, res) => {
    const cart = await getCart(req, res);
    await db.cartItem.deleteMany({
      where: { id: req.params.id, cartId: cart.id },
    });
    res.json({ success: true });
  }),
);
shoppingRouter.post(
  "/cart/quote",
  route(async (req, res) => {
    const input = z
      .object({
        coupon: z.string().max(50).optional(),
        email: z.string().email().optional(),
        gift: z.boolean().optional(),
      })
      .parse(req.body);
    const cart = await getCart(req, res);
    const full = await db.cart.findUniqueOrThrow({
      where: { id: cart.id },
      include: cartInclude,
    });
    res.json(await calculateTotals(full.items, input));
  }),
);
shoppingRouter.get(
  "/wishlist",
  route(async (req, res) => {
    const id = userId(req);
    const wishlist = await db.wishlist.upsert({
      where: { userId: id },
      create: { userId: id },
      update: {},
    });
    res.json(
      await db.wishlistItem.findMany({
        where: {
          wishlistId: wishlist.id,
          product: { published: true, deletedAt: null },
        },
        include: { product: { include: productInclude } },
        orderBy: { createdAt: "desc" },
      }),
    );
  }),
);
shoppingRouter.post(
  "/wishlist",
  route(async (req, res) => {
    const id = userId(req);
    const { productId } = z.object({ productId: z.string() }).parse(req.body);
    const product = await db.product.findFirst({
      where: { id: productId, published: true, deletedAt: null },
    });
    if (!product) fail(404, "Product not found.");
    const wishlist = await db.wishlist.upsert({
      where: { userId: id },
      create: { userId: id },
      update: {},
    });
    await db.wishlistItem.upsert({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
      create: { wishlistId: wishlist.id, productId },
      update: {},
    });
    res.status(201).json({ success: true });
  }),
);
shoppingRouter.delete(
  "/wishlist/:productId",
  route(async (req, res) => {
    const id = userId(req);
    await db.wishlistItem.deleteMany({
      where: { productId: req.params.productId, wishlist: { userId: id } },
    });
    res.json({ success: true });
  }),
);
export const addressSchema = z.object({
  label: z.enum(["Home", "Work", "Other"]).default("Home"),
  fullName: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .regex(/^[6-9][0-9]{9}$/, "Enter a valid Indian mobile number."),
  alternatePhone: z.string().max(15).nullish().transform((value) => value ?? ""),
  line1: z.string().trim().min(5).max(200),
  line2: z.string().max(200).nullish().transform((value) => value ?? ""),
  landmark: z.string().max(100).nullish().transform((value) => value ?? ""),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pinCode: z.string().regex(/^[1-9][0-9]{5}$/),
  country: z.literal("India").default("India"),
  isDefault: z.boolean().default(false),
});
shoppingRouter.get(
  "/addresses",
  route(async (req, res) =>
    res.json(
      await db.address.findMany({
        where: { userId: userId(req) },
        orderBy: { isDefault: "desc" },
      }),
    ),
  ),
);
shoppingRouter.post(
  "/addresses",
  route(async (req, res) => {
    const id = userId(req);
    const input = addressSchema.parse(req.body);
    const address = await db.$transaction(async (tx) => {
      if (input.isDefault)
        await tx.address.updateMany({
          where: { userId: id },
          data: { isDefault: false },
        });
      return tx.address.create({ data: { ...input, userId: id } });
    });
    res.status(201).json(address);
  }),
);
shoppingRouter.patch(
  "/addresses/:id",
  route(async (req, res) => {
    const id = userId(req);
    const input = addressSchema.partial().parse(req.body);
    if (
      !(await db.address.findFirst({
        where: { id: req.params.id, userId: id },
      }))
    )
      fail(404, "Address not found.");
    const address = await db.$transaction(async (tx) => {
      if (input.isDefault)
        await tx.address.updateMany({
          where: { userId: id },
          data: { isDefault: false },
        });
      return tx.address.update({ where: { id: req.params.id }, data: input });
    });
    res.json(address);
  }),
);
shoppingRouter.delete(
  "/addresses/:id",
  route(async (req, res) => {
    await db.address.deleteMany({
      where: { id: req.params.id, userId: userId(req) },
    });
    res.json({ success: true });
  }),
);
shoppingRouter.post(
  "/newsletter",
  route(async (req, res) => {
    const input = z
      .object({
        email: z
          .string()
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
        consent: z.literal(true),
      })
      .parse(req.body);
    const existing = await db.newsletterSubscriber.findUnique({
      where: { email: input.email },
    });
    await db.newsletterSubscriber.upsert({
      where: { email: input.email },
      create: input,
      update: { consent: true },
    });
    if (!existing)
      await queueEmail(
        input.email,
        "You’re on the list",
        "<p>Thank you for joining the Saphire circle. You will receive new collection announcements and thoughtful stories.</p>",
      );
    res.json({ message: "Welcome to the Saphire circle." });
  }),
);
shoppingRouter.post(
  "/support",
  route(async (req, res) => {
    const input = z
      .object({
        email: z.string().email().max(254),
        subject: z.string().trim().min(3).max(150),
        message: z.string().trim().min(10).max(3000),
      })
      .parse(req.body);
    const ticket = await db.supportTicket.create({
      data: { ...input, userId: req.user?.id },
    });
    res
      .status(201)
      .json({ message: "Your request has been received.", id: ticket.id });
  }),
);
shoppingRouter.get(
  "/notifications",
  route(async (req, res) =>
    res.json(
      await db.notification.findMany({
        where: { userId: userId(req) },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ),
  ),
);
shoppingRouter.patch(
  "/notifications/:id",
  route(async (req, res) => {
    await db.notification.updateMany({
      where: { id: req.params.id, userId: userId(req) },
      data: { read: true },
    });
    res.json({ success: true });
  }),
);
