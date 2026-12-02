import { Router } from "express";
import { z } from "zod";
import { OrderStatus } from "@prisma/client";
import { v2 as cloudinary } from "cloudinary";
import { db } from "../db.js";
import { route, fail } from "../lib/http.js";
import { permission, userId, safeUser } from "../middleware/auth.js";
import { invalidateCatalog } from "../services/cache.js";
import {
  orderInclude,
  changeOrderStatus,
  transitions,
} from "../services/orders.js";
import { queueEmail, escapeHtml } from "../services/email.js";
export const adminRouter = Router();
adminRouter.use((req, res, next) => {
  if (!req.user) {
    res.status(401).json({ error: "Please sign in." });
    return;
  }
  if (!req.user.roles.some((r) => r !== "CUSTOMER")) {
    res.status(403).json({ error: "Administrative access required." });
    return;
  }
  next();
});
const audit = async (
  actorId: string,
  action: string,
  entity: string,
  entityId?: string,
) => {
  await db.auditLog.create({ data: { actorId, action, entity, entityId } });
};
const money = z.number().int().min(0).max(100000000);
const imageUrl = z
  .string()
  .refine((v) => {
    if (/^\/images\/photo-[a-z0-9-]+\.jpg$/.test(v)) return true;
    try {
      return (
        ["images.unsplash.com", "res.cloudinary.com"].includes(
          new URL(v).hostname,
        ) && new URL(v).protocol === "https:"
      );
    } catch {
      return false;
    }
  }, "Use a project catalogue image path or an HTTPS Cloudinary or Unsplash image URL.");
const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  sku: z.string().min(2).max(60),
  description: z.string().min(20).max(10000),
  price: money,
  compareAtPrice: money.nullable().optional(),
  categoryId: z.string(),
  subcategoryId: z.string().nullable().optional(),
  materialId: z.string(),
  gemstoneId: z.string().nullable().optional(),
  plating: z.string().max(100),
  color: z.string().max(50),
  occasion: z.string().max(100),
  dimensions: z.string().max(150).optional(),
  weight: z.string().max(50).optional(),
  care: z.string().max(3000).optional(),
  published: z.boolean().default(true),
  featured: z.boolean().default(false),
  seoTitle: z.string().max(150).optional(),
  seoDescription: z.string().max(300).optional(),
  collectionIds: z.array(z.string()).default([]),
  images: z
    .array(
      z.object({
        url: imageUrl,
        publicId: z.string().optional(),
        alt: z.string().max(200),
        type: z.enum(["image", "video"]).default("image"),
      }),
    )
    .min(1)
    .max(12),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        sku: z.string().min(2),
        size: z.string().max(50),
        color: z.string().max(50),
        price: money.nullable().optional(),
        quantity: z.number().int().min(0).max(100000).optional(),
      }),
    )
    .min(1)
    .max(100),
});
adminRouter.get(
  "/overview",
  permission("analytics"),
  route(async (_req, res) => {
    const [
      products,
      customers,
      orders,
      paid,
      pending,
      completed,
      lowStock,
      outOfStock,
      trends,
      topProducts,
      statuses,
      categoryPerformance,
    ] = await Promise.all([
      db.product.count({ where: { deletedAt: null } }),
      db.user.count({
        where: { roles: { some: { role: { name: "CUSTOMER" } } } },
      }),
      db.order.count(),
      db.order.aggregate({
        where: {
          payment: { status: "PAID" },
          status: { notIn: ["CANCELLED", "REFUNDED"] },
        },
        _sum: { total: true },
        _avg: { total: true },
      }),
      db.order.count({
        where: {
          status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "PACKED"] },
        },
      }),
      db.order.count({ where: { status: "DELIVERED" } }),
      db.inventory.count({ where: { quantity: { gt: 0, lte: 5 } } }),
      db.inventory.count({ where: { quantity: 0 } }),
      db.$queryRaw`SELECT to_char(date_trunc('day',o."createdAt"),'YYYY-MM-DD') AS date, SUM(o.total)::int AS revenue, COUNT(*)::int AS orders FROM "Order" o JOIN "Payment" p ON p."orderId"=o.id WHERE p.status='PAID' AND o.status NOT IN ('CANCELLED','REFUNDED') AND o."createdAt">NOW()-INTERVAL '30 days' GROUP BY 1 ORDER BY 1`,
      db.$queryRaw`SELECT i.name,SUM(i.quantity)::int AS quantity,SUM(i."unitPrice"*i.quantity)::int AS revenue FROM "OrderItem" i JOIN "Order" o ON o.id=i."orderId" WHERE o.status NOT IN ('CANCELLED','REFUNDED') GROUP BY i.name ORDER BY quantity DESC LIMIT 5`,
      db.order.groupBy({ by: ["status"], _count: { _all: true } }),
      db.$queryRaw`SELECT c.name, SUM(i.quantity)::int AS quantity,SUM(i."unitPrice"*i.quantity)::int AS revenue FROM "OrderItem" i JOIN "ProductVariant" v ON v.id=i."variantId" JOIN "Product" p ON p.id=v."productId" JOIN "Category" c ON c.id=p."categoryId" JOIN "Order" o ON o.id=i."orderId" WHERE o.status NOT IN ('CANCELLED','REFUNDED') GROUP BY c.name ORDER BY revenue DESC`,
    ]);
    res.json({
      products,
      customers,
      orders,
      revenue: paid._sum.total || 0,
      averageOrderValue: Math.round(paid._avg.total || 0),
      pending,
      completed,
      lowStock,
      outOfStock,
      trends,
      topProducts,
      statuses,
      categoryPerformance,
    });
  }),
);
adminRouter.get(
  "/products",
  permission("products"),
  route(async (req, res) => {
    res.json(
      await db.product.findMany({
        where: {
          deletedAt: null,
          ...(req.query.q
            ? { name: { contains: String(req.query.q), mode: "insensitive" } }
            : {}),
        },
        include: {
          category: true,
          material: true,
          images: true,
          collections: true,
          variants: { include: { inventory: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    );
  }),
);
adminRouter.post(
  "/products",
  permission("products"),
  route(async (req, res) => {
    const { images, variants, collectionIds, ...input } = productSchema.parse(
      req.body,
    );
    if (
      input.compareAtPrice !== null &&
      input.compareAtPrice !== undefined &&
      input.compareAtPrice < input.price
    )
      fail(422, "Compare-at price must be greater than the selling price.");
    const product = await db.product.create({
      data: {
        ...input,
        images: { create: images.map((i, position) => ({ ...i, position })) },
        collections: { connect: collectionIds.map((id) => ({ id })) },
        variants: {
          create: variants.map(({ quantity, id, ...v }) => ({
            ...v,
            inventory: {
              create: {
                quantity: quantity || 0,
                movements: {
                  create: {
                    delta: quantity || 0,
                    reason: "Opening inventory",
                    actorId: req.user!.id,
                  },
                },
              },
            },
          })),
        },
      },
    });
    await audit(req.user!.id, "product.create", "Product", product.id);
    await invalidateCatalog();
    res.status(201).json(product);
  }),
);
adminRouter.patch(
  "/products/:id",
  permission("products"),
  route(async (req, res) => {
    const { images, variants, collectionIds, ...input } = productSchema.parse(
      req.body,
    );
    if (input.compareAtPrice != null && input.compareAtPrice < input.price)
      fail(422, "Compare-at price must exceed price.");
    const product = await db.$transaction(async (tx) => {
      const existing = await tx.product.findUniqueOrThrow({
        where: { id: req.params.id },
        include: { variants: true },
      });
      for (const variant of existing.variants)
        if (!variants.some((v) => v.id === variant.id))
          fail(
            422,
            "Existing variants cannot be removed. Set their stock to zero instead.",
          );
      await tx.productImage.deleteMany({ where: { productId: existing.id } });
      const product = await tx.product.update({
        where: { id: existing.id },
        data: {
          ...input,
          images: { create: images.map((i, position) => ({ ...i, position })) },
          collections: { set: collectionIds.map((id) => ({ id })) },
        },
      });
      for (const { id, quantity, ...variant } of variants) {
        if (id) {
          if (!existing.variants.some((v) => v.id === id))
            fail(422, "Variant does not belong to this product.");
          await tx.productVariant.update({ where: { id }, data: variant });
        } else
          await tx.productVariant.create({
            data: {
              ...variant,
              productId: existing.id,
              inventory: {
                create: {
                  quantity: quantity || 0,
                  movements: {
                    create: {
                      delta: quantity || 0,
                      reason: "New variant opening stock",
                      actorId: req.user!.id,
                    },
                  },
                },
              },
            },
          });
      }
      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: "product.update",
          entity: "Product",
          entityId: existing.id,
        },
      });
      return product;
    });
    await invalidateCatalog();
    res.json(product);
  }),
);
adminRouter.delete(
  "/products/:id",
  permission("products"),
  route(async (req, res) => {
    await db.product.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date(), published: false },
    });
    await audit(req.user!.id, "product.archive", "Product", req.params.id);
    await invalidateCatalog();
    res.json({ success: true });
  }),
);
adminRouter.post(
  "/products/bulk",
  permission("products"),
  route(async (req, res) => {
    const input = z
      .object({
        ids: z.array(z.string()).min(1).max(100),
        published: z.boolean(),
      })
      .parse(req.body);
    const result = await db.product.updateMany({
      where: { id: { in: input.ids }, deletedAt: null },
      data: { published: input.published },
    });
    await audit(req.user!.id, "product.bulk", "Product");
    await invalidateCatalog();
    res.json(result);
  }),
);
adminRouter.get(
  "/inventory",
  permission("inventory"),
  route(async (_req, res) =>
    res.json(
      await db.inventory.findMany({
        include: {
          variant: {
            include: {
              product: { select: { name: true, sku: true, price: true } },
            },
          },
          movements: { orderBy: { createdAt: "desc" }, take: 10 },
        },
        orderBy: { quantity: "asc" },
      }),
    ),
  ),
);
adminRouter.post(
  "/inventory/:id/adjust",
  permission("inventory"),
  route(async (req, res) => {
    const input = z
      .object({
        delta: z
          .number()
          .int()
          .min(-100000)
          .max(100000)
          .refine((v) => v !== 0),
        reason: z.string().trim().min(5).max(300),
      })
      .parse(req.body);
    const inventory = await db.$transaction(async (tx) => {
      const changed = await tx.inventory.updateMany({
        where: {
          id: req.params.id,
          ...(input.delta < 0 ? { quantity: { gte: -input.delta } } : {}),
        },
        data: { quantity: { increment: input.delta } },
      });
      if (!changed.count)
        fail(
          422,
          "Adjustment would create negative stock, or inventory does not exist.",
        );
      await tx.inventoryMovement.create({
        data: {
          inventoryId: req.params.id,
          delta: input.delta,
          reason: input.reason,
          actorId: req.user!.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: "inventory.adjust",
          entity: "Inventory",
          entityId: req.params.id,
          details: input,
        },
      });
      return tx.inventory.findUnique({ where: { id: req.params.id } });
    });
    await invalidateCatalog();
    res.json(inventory);
  }),
);
adminRouter.get(
  "/categories",
  permission("content"),
  route(async (_req, res) =>
    res.json(
      await db.category.findMany({
        include: { subcategories: true },
        orderBy: { position: "asc" },
      }),
    ),
  ),
);
const categorySchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  description: z.string().max(2000).optional(),
  image: imageUrl.optional().nullable(),
  active: z.boolean().default(true),
  position: z.number().int().min(0).default(0),
});
adminRouter.post(
  "/categories",
  permission("content"),
  route(async (req, res) => {
    res
      .status(201)
      .json(await db.category.create({ data: categorySchema.parse(req.body) }));
    await invalidateCatalog();
  }),
);
adminRouter.patch(
  "/categories/:id",
  permission("content"),
  route(async (req, res) => {
    res.json(
      await db.category.update({
        where: { id: req.params.id },
        data: categorySchema.partial().parse(req.body),
      }),
    );
    await audit(req.user!.id, "category.update", "Category", req.params.id);
    await invalidateCatalog();
  }),
);
adminRouter.post(
  "/categories/:id/subcategories",
  permission("content"),
  route(async (req, res) => {
    const input = z
      .object({
        name: z.string().min(2).max(100),
        slug: z.string().regex(/^[a-z0-9-]+$/),
      })
      .parse(req.body);
    res
      .status(201)
      .json(
        await db.subcategory.create({
          data: { ...input, categoryId: req.params.id },
        }),
      );
    await invalidateCatalog();
  }),
);
adminRouter.get(
  "/collections",
  permission("content"),
  route(async (_req, res) => res.json(await db.collection.findMany())),
);
const collectionSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  description: z.string().max(2000).optional(),
  image: imageUrl.optional().nullable(),
  active: z.boolean().default(true),
  featured: z.boolean().default(false),
});
adminRouter.post(
  "/collections",
  permission("content"),
  route(async (req, res) => {
    res
      .status(201)
      .json(
        await db.collection.create({ data: collectionSchema.parse(req.body) }),
      );
    await invalidateCatalog();
  }),
);
adminRouter.patch(
  "/collections/:id",
  permission("content"),
  route(async (req, res) => {
    res.json(
      await db.collection.update({
        where: { id: req.params.id },
        data: collectionSchema.partial().parse(req.body),
      }),
    );
    await invalidateCatalog();
  }),
);
adminRouter.get(
  "/materials",
  permission("products"),
  route(async (_req, res) => res.json(await db.material.findMany())),
);
adminRouter.post(
  "/materials",
  permission("products"),
  route(async (req, res) =>
    res
      .status(201)
      .json(
        await db.material.create({
          data: z.object({ name: z.string().min(2).max(100) }).parse(req.body),
        }),
      ),
  ),
);
adminRouter.get(
  "/orders",
  permission("orders"),
  route(async (req, res) => {
    const status = req.query.status
      ? z.nativeEnum(OrderStatus).parse(req.query.status)
      : undefined;
    res.json(
      await db.order.findMany({
        where: {
          ...(status && { status }),
          ...(req.query.q && {
            OR: [
              {
                number: { contains: String(req.query.q), mode: "insensitive" },
              },
              { email: { contains: String(req.query.q), mode: "insensitive" } },
            ],
          }),
        },
        include: orderInclude,
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    );
  }),
);
adminRouter.get("/orders/transitions", permission("orders"), (_req, res) => {
  res.json(transitions);
});
adminRouter.patch(
  "/orders/:id/status",
  permission("orders"),
  route(async (req, res) => {
    const { status, note } = z
      .object({
        status: z.nativeEnum(OrderStatus),
        note: z.string().max(500).optional(),
      })
      .parse(req.body);
    const order = await changeOrderStatus(
      req.params.id,
      status,
      req.user!.id,
      note,
    );
    await queueEmail(
      order.email,
      `Your Saphire order is ${status.toLowerCase().replaceAll("_", " ")}`,
      `<p>Order ${escapeHtml(order.number)} has been updated.</p>`,
    );
    await invalidateCatalog();
    res.json(order);
  }),
);
adminRouter.post(
  "/orders/:id/shipment",
  permission("orders"),
  route(async (req, res) => {
    const input = z
      .object({
        carrier: z.string().min(2).max(100),
        trackingNumber: z.string().min(3).max(100),
        trackingUrl: z
          .string()
          .url()
          .refine((v) => v.startsWith("https://"))
          .optional(),
      })
      .parse(req.body);
    res.json(
      await db.shipment.upsert({
        where: { orderId: req.params.id },
        create: { ...input, orderId: req.params.id },
        update: input,
      }),
    );
    await audit(req.user!.id, "shipment.update", "Order", req.params.id);
  }),
);
adminRouter.get(
  "/customers",
  permission("customers"),
  route(async (req, res) =>
    res.json(
      await db.user.findMany({
        where: {
          roles: { some: { role: { name: "CUSTOMER" } } },
          ...(req.query.q
            ? {
                OR: [
                  {
                    name: {
                      contains: String(req.query.q),
                      mode: "insensitive",
                    },
                  },
                  {
                    email: {
                      contains: String(req.query.q),
                      mode: "insensitive",
                    },
                  },
                ],
              }
            : {}),
        },
        select: {
          ...safeUser,
          active: true,
          deletionRequestedAt: true,
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    ),
  ),
);
adminRouter.patch(
  "/customers/:id",
  permission("customers"),
  route(async (req, res) => {
    const input = z.object({ active: z.boolean() }).parse(req.body);
    const customer = await db.user.findFirst({
      where: {
        id: req.params.id,
        roles: { every: { role: { name: "CUSTOMER" } } },
      },
    });
    if (!customer) fail(403, "Only customer accounts can be changed here.");
    res.json(
      await db.user.update({
        where: { id: req.params.id },
        data: input,
        select: safeUser,
      }),
    );
    await audit(req.user!.id, "customer.status", "User", req.params.id);
  }),
);
adminRouter.get(
  "/customers/:id/orders",
  permission("customers"),
  route(async (req, res) =>
    res.json(
      await db.order.findMany({
        where: { userId: req.params.id },
        include: orderInclude,
        orderBy: { createdAt: "desc" },
      }),
    ),
  ),
);
adminRouter.get(
  "/payments",
  permission("orders"),
  route(async (_req, res) =>
    res.json(
      await db.payment.findMany({
        include: {
          order: { select: { number: true, email: true, status: true } },
          transactions: true,
          refunds: true,
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    ),
  ),
);
adminRouter.get(
  "/returns",
  permission("orders"),
  route(async (_req, res) =>
    res.json(
      await db.returnRequest.findMany({
        include: {
          order: {
            select: { number: true, status: true, email: true, total: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ),
  ),
);
adminRouter.patch(
  "/returns/:id",
  permission("orders"),
  route(async (req, res) => {
    const { status } = z
      .object({ status: z.enum(["APPROVED", "REJECTED", "RECEIVED"]) })
      .parse(req.body);
    const result = await db.$transaction(
      async (tx) => {
        const request = await tx.returnRequest.findUniqueOrThrow({
          where: { id: req.params.id },
          include: { order: { include: { items: true } } },
        });
        if (request.status === "RECEIVED" || request.status === "REJECTED")
          fail(422, "This request is already closed.");
        if (status === "RECEIVED" && request.status !== "APPROVED")
          fail(422, "Approve this return before marking it received.");
        if (status === "RECEIVED") {
          for (const item of request.order.items) {
            const inv = await tx.inventory.update({
              where: { variantId: item.variantId },
              data: { quantity: { increment: item.quantity } },
            });
            await tx.inventoryMovement.create({
              data: {
                inventoryId: inv.id,
                delta: item.quantity,
                reason: `Return received: ${request.order.number}`,
                actorId: req.user!.id,
              },
            });
          }
          await tx.order.update({
            where: { id: request.orderId },
            data: {
              status: "RETURNED",
              history: {
                create: {
                  status: "RETURNED",
                  note: "Return received by staff",
                },
              },
            },
          });
          const payment = await tx.payment.findUnique({
            where: { orderId: request.orderId },
          });
          if (payment?.status === "PAID")
            await tx.refund.create({
              data: {
                paymentId: payment.id,
                amount: request.order.total,
                reason: request.reason,
              },
            });
        }
        if (status === "REJECTED")
          await tx.order.update({
            where: { id: request.orderId },
            data: {
              status: "DELIVERED",
              history: {
                create: {
                  status: "DELIVERED",
                  note: "Return request rejected",
                },
              },
            },
          });
        return tx.returnRequest.update({
          where: { id: request.id },
          data: { status },
        });
      },
      { isolationLevel: "Serializable" },
    );
    await audit(req.user!.id, "return.update", "ReturnRequest", req.params.id);
    await invalidateCatalog();
    res.json(result);
  }),
);
const couponSchema = z
  .object({
    code: z
      .string()
      .min(3)
      .max(40)
      .transform((v) => v.toUpperCase()),
    type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]),
    value: money,
    minOrder: money.default(0),
    maxDiscount: money.nullable().optional(),
    usageLimit: z.number().int().min(1).max(1000000),
    expiresAt: z.coerce.date(),
    active: z.boolean().default(true),
    firstOrderOnly: z.boolean().default(false),
    categoryId: z.string().nullable().optional(),
    productId: z.string().nullable().optional(),
  })
  .refine(
    (v) => v.type !== "PERCENT" || v.value <= 100,
    "Percentage discount cannot exceed 100.",
  );
adminRouter.get(
  "/coupons",
  permission("promotions"),
  route(async (_req, res) => res.json(await db.coupon.findMany())),
);
adminRouter.post(
  "/coupons",
  permission("promotions"),
  route(async (req, res) =>
    res
      .status(201)
      .json(await db.coupon.create({ data: couponSchema.parse(req.body) })),
  ),
);
adminRouter.patch(
  "/coupons/:id",
  permission("promotions"),
  route(async (req, res) => {
    res.json(
      await db.coupon.update({
        where: { id: req.params.id },
        data: couponSchema.parse(req.body),
      }),
    );
    await audit(req.user!.id, "coupon.update", "Coupon", req.params.id);
  }),
);
adminRouter.get(
  "/reviews",
  permission("reviews"),
  route(async (_req, res) =>
    res.json(
      await db.review.findMany({
        include: {
          user: { select: { name: true, email: true } },
          product: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ),
  ),
);
adminRouter.patch(
  "/reviews/:id",
  permission("reviews"),
  route(async (req, res) => {
    const { approved } = z.object({ approved: z.boolean() }).parse(req.body);
    res.json(
      await db.review.update({
        where: { id: req.params.id },
        data: { approved },
      }),
    );
    await invalidateCatalog();
  }),
);
adminRouter.delete(
  "/reviews/:id",
  permission("reviews"),
  route(async (req, res) => {
    await db.review.delete({ where: { id: req.params.id } });
    await audit(req.user!.id, "review.delete", "Review", req.params.id);
    await invalidateCatalog();
    res.json({ success: true });
  }),
);
adminRouter.get(
  "/content",
  permission("content"),
  route(async (_req, res) =>
    res.json({
      settings: await db.siteSettings.findMany({
        where: { NOT: { key: { startsWith: "private." } } },
      }),
      banners: await db.banner.findMany(),
    }),
  ),
);
adminRouter.put(
  "/content/:key",
  permission("content"),
  route(async (req, res) => {
    const key = z
      .string()
      .regex(/^[a-z0-9-]{2,60}$/)
      .parse(req.params.key);
    let value = z.object({ value: z.unknown() }).parse(req.body).value;
    if (value === undefined) fail(422, "Content value is required.");
    if (key === "shipping") {
      if (
        !req.user!.roles.includes("SUPER_ADMIN") &&
        !req.user!.permissions.includes("settings")
      )
        fail(403, "Settings permission required.");
      value = z
        .object({
          freeAbove: money,
          standard: money,
          giftPackaging: money,
          blockedPins: z.array(z.string().regex(/^[1-9][0-9]{5}$/)),
          codEnabled: z.boolean(),
        })
        .parse(value);
    }
    if (key === "hero")
      value = z
        .object({
          eyebrow: z.string().max(100),
          title: z.string().max(160),
          description: z.string().max(400),
          image: imageUrl,
          link: z.string().regex(/^\/(?!\/)/),
          button: z.string().max(60),
        })
        .parse(value);
    res.json(
      await db.siteSettings.upsert({
        where: { key },
        create: { key, value: value as any },
        update: { value: value as any },
      }),
    );
    await audit(req.user!.id, "content.update", "SiteSettings", key);
    await invalidateCatalog();
  }),
);
const bannerSchema = z.object({
  title: z.string().max(160),
  subtitle: z.string().max(400),
  image: imageUrl,
  link: z.string().regex(/^\/(?!\/)/),
  active: z.boolean().default(true),
  position: z.number().int().min(0).default(0),
});
adminRouter.post(
  "/banners",
  permission("content"),
  route(async (req, res) =>
    res
      .status(201)
      .json(await db.banner.create({ data: bannerSchema.parse(req.body) })),
  ),
);
adminRouter.patch(
  "/banners/:id",
  permission("content"),
  route(async (req, res) =>
    res.json(
      await db.banner.update({
        where: { id: req.params.id },
        data: bannerSchema.partial().parse(req.body),
      }),
    ),
  ),
);
adminRouter.delete(
  "/banners/:id",
  permission("content"),
  route(async (req, res) => {
    await db.banner.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  }),
);
adminRouter.get(
  "/staff",
  permission("staff"),
  route(async (_req, res) =>
    res.json({
      users: await db.user.findMany({ select: { ...safeUser, active: true } }),
      roles: await db.role.findMany({ include: { permissions: true } }),
    }),
  ),
);
adminRouter.patch(
  "/staff/:id/roles",
  permission("staff"),
  route(async (req, res) => {
    const { roles } = z
      .object({
        roles: z
          .array(
            z.enum([
              "SUPER_ADMIN",
              "ADMIN",
              "INVENTORY_MANAGER",
              "ORDER_MANAGER",
              "CUSTOMER",
            ]),
          )
          .min(1),
      })
      .parse(req.body);
    if (req.params.id === userId(req))
      fail(422, "You cannot change your own roles.");
    await db.$transaction(async (tx) => {
      const found = await tx.role.findMany({ where: { name: { in: roles } } });
      await tx.userRole.deleteMany({ where: { userId: req.params.id } });
      await tx.userRole.createMany({
        data: found.map((r) => ({ userId: req.params.id, roleId: r.id })),
      });
      await tx.refreshToken.updateMany({
        where: { userId: req.params.id },
        data: { revokedAt: new Date() },
      });
    });
    await audit(req.user!.id, "staff.roles", "User", req.params.id);
    res.json({ success: true });
  }),
);
adminRouter.get(
  "/audit",
  permission("audit"),
  route(async (_req, res) =>
    res.json(
      await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
    ),
  ),
);
adminRouter.get(
  "/support",
  permission("customers"),
  route(async (_req, res) =>
    res.json(
      await db.supportTicket.findMany({
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    ),
  ),
);
adminRouter.patch(
  "/support/:id",
  permission("customers"),
  route(async (req, res) => {
    const { status } = z
      .object({ status: z.enum(["OPEN", "IN_PROGRESS", "CLOSED"]) })
      .parse(req.body);
    res.json(
      await db.supportTicket.update({
        where: { id: req.params.id },
        data: { status },
      }),
    );
  }),
);
adminRouter.get(
  "/emails",
  permission("settings"),
  route(async (_req, res) =>
    res.json(
      await db.emailEvent.findMany({
        select: {
          id: true,
          to: true,
          subject: true,
          status: true,
          attempts: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ),
  ),
);
adminRouter.post(
  "/media/sign",
  permission("products"),
  route(async (req, res) => {
    const { resourceType } = z
      .object({ resourceType: z.enum(["image", "video"]).default("image") })
      .parse(req.body);
    if (
      !process.env.CLOUDINARY_API_SECRET ||
      !process.env.CLOUDINARY_CLOUD_NAME
    )
      fail(
        503,
        "Configure Cloudinary environment variables to enable uploads. You can use a licensed image URL in the meantime.",
      );
    const timestamp = Math.floor(Date.now() / 1000);
    const params = {
      timestamp,
      folder: "saphire",
      allowed_formats:
        resourceType === "image" ? "jpg,jpeg,png,webp,avif" : "mp4,webm",
      max_file_size: resourceType === "image" ? 10000000 : 50000000,
    };
    res.json({
      ...params,
      signature: cloudinary.utils.api_sign_request(
        params,
        process.env.CLOUDINARY_API_SECRET!,
      ),
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      resourceType,
    });
  }),
);
adminRouter.delete(
  "/media",
  permission("products"),
  route(async (req, res) => {
    const { publicId, resourceType } = z
      .object({
        publicId: z.string().startsWith("saphire/"),
        resourceType: z.enum(["image", "video"]).default("image"),
      })
      .parse(req.body);
    if (!process.env.CLOUDINARY_API_SECRET)
      fail(503, "Cloudinary is not configured.");
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    res.json(
      await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
      }),
    );
    await audit(req.user!.id, "media.delete", "Media", publicId);
  }),
);
const csv = (rows: unknown[][]) =>
  rows
    .map((row) =>
      row.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(","),
    )
    .join("\r\n");
adminRouter.get(
  "/export/:type",
  route(async (req, res) => {
    const type = z
      .enum(["orders", "products", "customers", "inventory"])
      .parse(req.params.type);
    const action =
      type === "inventory"
        ? "inventory"
        : type === "products"
          ? "products"
          : type === "customers"
            ? "customers"
            : "analytics";
    if (
      !req.user!.roles.includes("SUPER_ADMIN") &&
      !req.user!.permissions.includes(action)
    )
      fail(403, "You do not have export permission.");
    let rows: unknown[][] = [];
    if (type === "orders") {
      const orders = await db.order.findMany({
        orderBy: { createdAt: "desc" },
      });
      rows = [
        ["number", "email", "status", "total_minor", "date"],
        ...orders.map((o) => [
          o.number,
          o.email,
          o.status,
          o.total,
          o.createdAt.toISOString(),
        ]),
      ];
    }
    if (type === "products") {
      const products = await db.product.findMany({
        where: { deletedAt: null },
      });
      rows = [
        ["sku", "name", "price_minor", "published"],
        ...products.map((p) => [p.sku, p.name, p.price, p.published]),
      ];
    }
    if (type === "customers") {
      const users = await db.user.findMany({
        where: { roles: { some: { role: { name: "CUSTOMER" } } } },
        select: { name: true, email: true, createdAt: true },
      });
      rows = [
        ["name", "email", "joined"],
        ...users.map((u) => [u.name, u.email, u.createdAt.toISOString()]),
      ];
    }
    if (type === "inventory") {
      const inventory = await db.inventory.findMany({
        include: { variant: true },
      });
      rows = [
        ["sku", "quantity", "reserved"],
        ...inventory.map((i) => [i.variant.sku, i.quantity, i.reserved]),
      ];
    }
    // Prevent spreadsheet formula execution when staff open exports.
    rows = rows.map((row) =>
      row.map((v) =>
        typeof v === "string" && /^[=+@\-\t\r]/.test(v) ? `'${v}` : v,
      ),
    );
    res
      .type("text/csv")
      .setHeader(
        "Content-Disposition",
        `attachment; filename="saphire-${type}.csv"`,
      );
    res.send(csv(rows));
    await audit(req.user!.id, "export", "Report", type);
  }),
);
