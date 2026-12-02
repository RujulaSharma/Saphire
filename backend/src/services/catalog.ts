import { Prisma } from "@prisma/client";
import { db } from "../db.js";
import { z } from "zod";
export const productInclude = {
  images: { orderBy: { position: "asc" as const } },
  category: true,
  material: true,
  gemstone: true,
  collections: true,
  variants: { include: { inventory: true } },
  reviews: {
    where: { approved: true },
    select: {
      id: true,
      rating: true,
      title: true,
      body: true,
      verifiedPurchase: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  },
} satisfies Prisma.ProductInclude;
export const catalogQuery = z.object({
  q: z.string().max(100).optional(),
  category: z.string().optional(),
  subcategory: z.string().optional(),
  collection: z.string().optional(),
  material: z.string().optional(),
  color: z.string().optional(),
  plating: z.string().optional(),
  gemstone: z.string().optional(),
  occasion: z.string().optional(),
  size: z.string().optional(),
  available: z.string().optional(),
  featured: z.string().optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  min: z.coerce.number().min(0).optional(),
  max: z.coerce.number().min(0).optional(),
  sort: z
    .enum([
      "newest",
      "bestselling",
      "price-asc",
      "price-desc",
      "rating",
      "featured",
    ])
    .default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
});
export async function listProducts(input: unknown) {
  const q = catalogQuery.parse(input);
  const where: Prisma.ProductWhereInput = {
    published: true,
    deletedAt: null,
    category: { active: true },
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: "insensitive" } },
        { description: { contains: q.q, mode: "insensitive" } },
        { sku: { contains: q.q, mode: "insensitive" } },
      ],
    }),
    ...(q.category && { category: { slug: q.category, active: true } }),
    ...(q.subcategory && { subcategory: { slug: q.subcategory } }),
    ...(q.collection && {
      collections: { some: { slug: q.collection, active: true } },
    }),
    ...(q.material && { material: { name: q.material } }),
    ...(q.color && { color: q.color }),
    ...(q.plating && { plating: q.plating }),
    ...(q.gemstone && { gemstone: { name: q.gemstone } }),
    ...(q.occasion && { occasion: q.occasion }),
    ...(q.featured === "true" && { featured: true }),
    ...((q.min !== undefined || q.max !== undefined) && {
      price: { gte: q.min, lte: q.max },
    }),
    ...((q.size || q.available === "true") && {
      variants: {
        some: {
          ...(q.size && { size: q.size }),
          ...(q.available === "true" && { inventory: { quantity: { gt: 0 } } }),
        },
      },
    }),
  };
  if (q.rating) {
    const rated = await db.review.groupBy({
      by: ["productId"],
      where: { approved: true },
      having: { rating: { _avg: { gte: q.rating } } },
    });
    where.id = { in: rated.map((r) => r.productId) };
  }
  const total = await db.product.count({ where });
  let orderBy: Prisma.ProductOrderByWithRelationInput[] =
    q.sort === "price-asc"
      ? [{ price: "asc" }]
      : q.sort === "price-desc"
        ? [{ price: "desc" }]
        : q.sort === "featured"
          ? [{ featured: "desc" }, { createdAt: "desc" }]
          : [{ createdAt: "desc" }];
  let products;
  if (q.sort === "rating" || q.sort === "bestselling") {
    const matches = await db.product.findMany({ where, select: { id: true } });
    if (!matches.length) return { products: [], total, page: q.page, pages: 0 };
    const ids = Prisma.join(matches.map((p) => p.id));
    const ranked =
      q.sort === "rating"
        ? await db.$queryRaw<{ id: string }[]>(
            Prisma.sql`SELECT p.id FROM "Product" p LEFT JOIN "Review" r ON r."productId"=p.id AND r.approved=true WHERE p.id IN (${ids}) GROUP BY p.id ORDER BY COALESCE(AVG(r.rating),0) DESC, p."createdAt" DESC LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`,
          )
        : await db.$queryRaw<{ id: string }[]>(
            Prisma.sql`SELECT p.id FROM "Product" p LEFT JOIN "ProductVariant" v ON v."productId"=p.id LEFT JOIN "OrderItem" i ON i."variantId"=v.id LEFT JOIN "Order" o ON o.id=i."orderId" WHERE p.id IN (${ids}) GROUP BY p.id ORDER BY COALESCE(SUM(CASE WHEN o.status NOT IN ('CANCELLED','RETURNED','REFUNDED') THEN i.quantity ELSE 0 END),0) DESC, p."createdAt" DESC LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`,
          );
    const found = await db.product.findMany({
      where: { id: { in: ranked.map((r) => r.id) } },
      include: productInclude,
    });
    products = ranked.map((r) => found.find((p) => p.id === r.id)!);
  } else
    products = await db.product.findMany({
      where,
      include: productInclude,
      orderBy,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
  return { products, total, page: q.page, pages: Math.ceil(total / q.limit) };
}
