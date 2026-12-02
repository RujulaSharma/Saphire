import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "../db.js";
import { route, fail } from "../lib/http.js";
import { permission } from "../middleware/auth.js";
import { invalidateCatalog } from "../services/cache.js";
export const reportsRouter = Router();
reportsRouter.get(
  "/reports",
  permission("analytics"),
  route(async (req, res) => {
    const period = z
      .enum(["day", "week", "month"])
      .default("day")
      .parse(req.query.period);
    const [
      sales,
      repeatCustomers,
      discounts,
      inventoryValue,
      acquisition,
      couponPerformance,
    ] = await Promise.all([
      db.$queryRaw(
        Prisma.sql`SELECT to_char(date_trunc(${period},o."createdAt"),'YYYY-MM-DD') AS period,SUM(o.total)::int AS revenue,COUNT(*)::int AS orders FROM "Order" o JOIN "Payment" p ON p."orderId"=o.id WHERE p.status='PAID' AND o.status NOT IN ('CANCELLED','REFUNDED') GROUP BY 1 ORDER BY 1 DESC LIMIT 100`,
      ),
      db.$queryRaw<
        { count: number }[]
      >`SELECT COUNT(*)::int AS count FROM (SELECT "userId" FROM "Order" WHERE "userId" IS NOT NULL AND status NOT IN ('CANCELLED','REFUNDED') GROUP BY "userId" HAVING COUNT(*)>1) customers`,
      db.order.aggregate({
        where: { status: { notIn: ["CANCELLED", "REFUNDED"] } },
        _sum: { discount: true },
      }),
      db.$queryRaw<
        { value: number }[]
      >`SELECT COALESCE(SUM(i.quantity*COALESCE(v.price,p.price)),0)::int AS value FROM "Inventory" i JOIN "ProductVariant" v ON v.id=i."variantId" JOIN "Product" p ON p.id=v."productId" WHERE p."deletedAt" IS NULL`,
      db.$queryRaw`SELECT to_char(date_trunc('month',u."createdAt"),'YYYY-MM') AS month,COUNT(*)::int AS customers FROM "User" u JOIN "UserRole" ur ON ur."userId"=u.id JOIN "Role" r ON r.id=ur."roleId" WHERE r.name='CUSTOMER' GROUP BY 1 ORDER BY 1 DESC`,
      db.coupon.findMany({
        select: { code: true, usedCount: true, active: true },
      }),
    ]);
    res.json({
      sales,
      repeatCustomers: repeatCustomers[0]?.count || 0,
      discounts: discounts._sum.discount || 0,
      inventoryValue: inventoryValue[0]?.value || 0,
      acquisition,
      couponPerformance,
    });
  }),
);
function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) fail(422, "CSV contains an unclosed quoted field.");
  row.push(field);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
reportsRouter.post(
  "/products/import",
  permission("products"),
  route(async (req, res) => {
    const { csv } = z.object({ csv: z.string().max(500000) }).parse(req.body);
    const rows = parseCsv(csv);
    const headers =
      rows.shift()?.map((s) => s.trim().replace(/^\uFEFF/, "")) || [];
    if (
      !["sku", "name", "price_minor", "published"].every((h) =>
        headers.includes(h),
      )
    )
      fail(422, "CSV must contain sku,name,price_minor,published columns.");
    if (!rows.length || rows.length > 500)
      fail(422, "Import between 1 and 500 product rows.");
    const entries = rows.map((row, i) => {
      const entry = Object.fromEntries(
        headers.map((h, j) => [h, row[j] || ""]),
      );
      return z
        .object({
          sku: z.string().min(1),
          name: z.string().min(2).max(160),
          price_minor: z.coerce.number().int().min(0).max(100000000),
          published: z.enum(["true", "false"]),
        })
        .parse(entry);
    });
    const count = await db.$transaction(async (tx) => {
      for (const entry of entries) {
        const product = await tx.product.findUnique({
          where: { sku: entry.sku },
        });
        if (!product)
          fail(
            422,
            `SKU ${entry.sku} does not exist. Create new products with the product editor before importing updates.`,
          );
        await tx.product.update({
          where: { sku: entry.sku },
          data: {
            name: entry.name,
            price: entry.price_minor,
            published: entry.published === "true",
          },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: "product.csv_import",
          entity: "Product",
          details: { rows: entries.length },
        },
      });
      return entries.length;
    });
    await invalidateCatalog();
    res.json({ message: `Updated ${count} products.`, count });
  }),
);
reportsRouter.post(
  "/payments/:id/collection",
  permission("orders"),
  route(async (req, res) => {
    const { reference } = z
      .object({ reference: z.string().trim().min(8).max(200) })
      .parse(req.body);
    const payment = await db.$transaction(
      async (tx) => {
        const p = await tx.payment.findUniqueOrThrow({
          where: { id: req.params.id },
          include: { order: true },
        });
        if (
          p.provider !== "cod" ||
          p.status !== "PENDING" ||
          p.order.status !== "DELIVERED"
        )
          fail(
            422,
            "Only delivered COD orders with pending payment can be recorded as collected.",
          );
        const updated = await tx.payment.update({
          where: { id: p.id },
          data: {
            status: "PAID",
            transactions: {
              create: {
                eventId: `cod_${p.id}`,
                status: "PAID",
                payload: { reference, recordedBy: req.user!.id },
              },
            },
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: req.user!.id,
            action: "payment.collection_recorded",
            entity: "Payment",
            entityId: p.id,
            details: { reference },
          },
        });
        return updated;
      },
      { isolationLevel: "Serializable" },
    );
    res.json(payment);
  }),
);
