import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { route, fail } from "../lib/http.js";
import { userId } from "../middleware/auth.js";
import { cached } from "../services/cache.js";
import { listProducts, productInclude } from "../services/catalog.js";
import { config } from "../config.js";
export const catalogRouter = Router();
catalogRouter.get(
  "/reviews",
  route(async (_req, res) => {
    res.json(
      await db.review.findMany({
        where: {
          approved: true,
          verifiedPurchase: true,
          product: { published: true, deletedAt: null },
        },
        select: {
          id: true,
          title: true,
          body: true,
          rating: true,
          user: { select: { name: true } },
          product: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
    );
  }),
);
catalogRouter.get(
  "/products",
  route(async (req, res) => {
    res.json(
      await cached(`catalog:products:${JSON.stringify(req.query)}`, () =>
        listProducts(req.query),
      ),
    );
  }),
);
catalogRouter.get(
  "/products/:slug",
  route(async (req, res) => {
    const product = await db.product.findFirst({
      where: {
        slug: req.params.slug,
        published: true,
        deletedAt: null,
        category: { active: true },
      },
      include: productInclude,
    });
    if (!product) fail(404, "This piece is no longer available.");
    res.json(product);
  }),
);
catalogRouter.post(
  "/products/:id/reviews",
  route(async (req, res) => {
    const id = userId(req);
    const input = z
      .object({
        rating: z.number().int().min(1).max(5),
        title: z.string().trim().min(3).max(120),
        body: z.string().trim().min(10).max(2000),
      })
      .parse(req.body);
    const purchased = await db.orderItem.findFirst({
      where: {
        variant: { productId: req.params.id },
        order: { userId: id, status: "DELIVERED" },
      },
    });
    const product = await db.product.findFirst({
      where: { id: req.params.id, published: true, deletedAt: null },
    });
    if (!product) fail(404, "Product not found.");
    await db.review.create({
      data: {
        ...input,
        userId: id,
        productId: req.params.id,
        verifiedPurchase: !!purchased,
      },
    });
    res
      .status(201)
      .json({ message: "Thank you. Your review is awaiting moderation." });
  }),
);
catalogRouter.get(
  "/categories",
  route(async (_req, res) => {
    res.json(
      await cached("catalog:categories", () =>
        db.category.findMany({
          where: { active: true },
          include: { subcategories: true },
          orderBy: { position: "asc" },
        }),
      ),
    );
  }),
);
catalogRouter.get(
  "/collections",
  route(async (_req, res) => {
    res.json(await db.collection.findMany({ where: { active: true } }));
  }),
);
catalogRouter.get(
  "/filters",
  route(async (_req, res) => {
    const [materials, gemstones, colors, occasions, sizes, platings] =
      await Promise.all([
        db.material.findMany(),
        db.gemstone.findMany(),
        db.product.findMany({ distinct: ["color"], select: { color: true } }),
        db.product.findMany({
          distinct: ["occasion"],
          select: { occasion: true },
        }),
        db.productVariant.findMany({
          distinct: ["size"],
          select: { size: true },
        }),
        db.product.findMany({
          distinct: ["plating"],
          select: { plating: true },
        }),
      ]);
    res.json({
      materials,
      gemstones,
      colors: colors.map((v) => v.color),
      occasions: occasions.map((v) => v.occasion),
      sizes: sizes.map((v) => v.size),
      platings: platings.map((v) => v.plating),
    });
  }),
);
catalogRouter.get(
  "/content",
  route(async (_req, res) => {
    const settings = await db.siteSettings.findMany();
    res.json({
      settings: Object.fromEntries(
        settings
          .filter((s) => !s.key.startsWith("private."))
          .map((s) => [s.key, s.value]),
      ),
      banners: await db.banner.findMany({
        where: { active: true },
        orderBy: { position: "asc" },
      }),
      developmentPayments:
        config.NODE_ENV !== "production" &&
        config.ALLOW_DEV_PAYMENTS === "true",
    });
  }),
);
catalogRouter.get(
  "/serviceability/:pin",
  route(async (req, res) => {
    const pin = z
      .string()
      .regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit Indian PIN code.")
      .parse(req.params.pin);
    const setting = await db.siteSettings.findUnique({
      where: { key: "shipping" },
    });
    const shipping = setting?.value as { blockedPins?: string[] } | undefined;
    res.json({
      serviceable: !shipping?.blockedPins?.includes(pin),
      estimate: "5–7 business days",
      message: shipping?.blockedPins?.includes(pin)
        ? "Delivery is currently unavailable to this PIN code."
        : "Standard delivery is available. Estimated 5–7 business days.",
    });
  }),
);
