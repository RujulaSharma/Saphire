import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import { db } from "../db.js";
import { config } from "../config.js";
import { fail, route } from "../lib/http.js";
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        roles: string[];
        permissions: string[];
      };
    }
  }
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const cookieOptions = {
  httpOnly: true,
  secure: config.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
export const authenticate = route(async (req, _res, next) => {
  if (req.cookies.saphire_access) {
    try {
      const payload = jwt.verify(
        req.cookies.saphire_access,
        config.JWT_SECRET,
        { algorithms: ["HS256"], issuer: "saphire", audience: "storefront" },
      ) as jwt.JwtPayload;
      const user = await db.user.findUnique({
        where: { id: payload.sub },
        include: {
          roles: { include: { role: { include: { permissions: true } } } },
        },
      });
      const session =
        typeof payload.sid === "string"
          ? await db.refreshToken.findFirst({
              where: {
                id: payload.sid,
                userId: user?.id,
                revokedAt: null,
                expiresAt: { gt: new Date() },
              },
              select: { id: true },
            })
          : null;
      if (user?.active && user.verified && session)
        req.user = {
          id: user.id,
          email: user.email,
          roles: user.roles.map((r) => r.role.name),
          permissions: [
            ...new Set(
              user.roles.flatMap((r) =>
                r.role.permissions.map((p) => p.action),
              ),
            ),
          ],
        };
    } catch {
      /* Invalid and expired access cookies are treated as anonymous. */
    }
  }
  next();
});
export function requireUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new Error("AUTH_REQUIRED"));
  next();
}
export const permission =
  (action: string) => (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(Object.assign(new Error("Please sign in."), { status: 401 }));
      return;
    }
    if (
      !req.user.roles.includes("SUPER_ADMIN") &&
      !req.user.permissions.includes(action)
    ) {
      next(
        Object.assign(
          new Error("You do not have permission for this action."),
          { status: 403 },
        ),
      );
      return;
    }
    next();
  };
export function userId(req: Request) {
  return req.user?.id || fail(401, "Please sign in to continue.");
}
export async function issueSession(user: { id: string; verified: boolean }, res: Response) {
  if (!user.verified) fail(403, "Please verify your email before signing in.");
  const refresh = randomBytes(48).toString("base64url");
  const session = await db.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hash(refresh),
      expiresAt: new Date(Date.now() + 30 * 86400000),
    },
  });
  const token = jwt.sign({ sid: session.id }, config.JWT_SECRET, {
    subject: user.id,
    expiresIn: "15m",
    issuer: "saphire",
    audience: "storefront",
    algorithm: "HS256",
  });
  res.cookie("saphire_access", token, { ...cookieOptions, maxAge: 15 * 60000 });
  res.cookie("saphire_refresh", refresh, {
    ...cookieOptions,
    maxAge: 30 * 86400000,
  });
}
export const safeUser = {
  id: true,
  email: true,
  name: true,
  phone: true,
  verified: true,
  marketingOptIn: true,
  createdAt: true,
  roles: { select: { role: { select: { name: true } } } },
} as const;
export async function getCart(req: Request, res: Response) {
  if (req.user)
    return db.cart.upsert({
      where: { userId: req.user.id },
      create: { userId: req.user.id },
      update: {},
    });
  let guestId = req.cookies.saphire_guest;
  if (!guestId || !/^[a-f0-9]{64}$/.test(guestId)) {
    guestId = randomBytes(32).toString("hex");
    res.cookie("saphire_guest", guestId, {
      ...cookieOptions,
      maxAge: 30 * 86400000,
    });
  }
  return db.cart.upsert({
    where: { guestId },
    create: { guestId },
    update: {},
  });
}
export async function mergeGuestCart(req: Request, id: string) {
  if (!req.cookies.saphire_guest) return;
  const guest = await db.cart.findUnique({
    where: { guestId: req.cookies.saphire_guest },
    include: { items: true },
  });
  if (!guest) return;
  await db.$transaction(async (tx) => {
    const cart = await tx.cart.upsert({
      where: { userId: id },
      create: { userId: id },
      update: {},
    });
    for (const item of guest.items) {
      const inventory = await tx.inventory.findUnique({
        where: { variantId: item.variantId },
      });
      const existing = await tx.cartItem.findUnique({
        where: {
          cartId_variantId: { cartId: cart.id, variantId: item.variantId },
        },
      });
      const quantity = Math.min(
        10,
        inventory?.quantity || 0,
        (existing?.quantity || 0) + item.quantity,
      );
      if (quantity > 0)
        await tx.cartItem.upsert({
          where: {
            cartId_variantId: { cartId: cart.id, variantId: item.variantId },
          },
          create: { cartId: cart.id, variantId: item.variantId, quantity },
          update: { quantity },
        });
    }
    await tx.cart.delete({ where: { id: guest.id } });
  });
}
