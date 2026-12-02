import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import rateLimit from "express-rate-limit";
import { db } from "../db.js";
import { config } from "../config.js";
import { route, fail } from "../lib/http.js";
import {
  hash,
  cookieOptions,
  issueSession,
  mergeGuestCart,
  safeUser,
  userId,
} from "../middleware/auth.js";
import { escapeHtml, queueEmail } from "../services/email.js";
export const authRouter = Router();
const email = z
  .string()
  .email()
  .max(254)
  .transform((s) => s.toLowerCase().trim());
const password = z.string().min(10, "Use at least 10 characters").max(72);
authRouter.use(
  rateLimit({
    windowMs: 15 * 60000,
    limit: config.NODE_ENV === "test" ? 500 : 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);
async function actionToken(id: string, purpose: string, to: string) {
  const token = randomBytes(32).toString("hex");
  await db.actionToken.create({
    data: {
      userId: id,
      purpose,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + 60 * 60000),
    },
  });
  const url = `${config.FRONTEND_URL}/${purpose === "RESET" ? "reset-password" : "verify-email"}?token=${token}`;
  await queueEmail(
    to,
    purpose === "RESET"
      ? "Reset your password"
      : "Welcome to Saphire — verify your email",
    `<p><a href="${escapeHtml(url)}">${purpose === "RESET" ? "Reset password" : "Verify email"}</a>. This link expires in one hour.</p>`,
  );
}
authRouter.post(
  "/register",
  route(async (req, res) => {
    const input = z
      .object({
        name: z.string().trim().min(2).max(100),
        email,
        password,
        marketingOptIn: z.boolean().default(false),
      })
      .parse(req.body);
    const role = await db.role.findUniqueOrThrow({
      where: { name: "CUSTOMER" },
    });
    const user = await db.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: await bcrypt.hash(input.password, 12),
        marketingOptIn: input.marketingOptIn,
        roles: { create: { roleId: role.id } },
      },
      select: safeUser,
    });
    await actionToken(user.id, "VERIFY", user.email);
    res.status(201).json({
      verificationRequired: true,
      message: "Check your inbox and verify your email before signing in. The link expires in one hour.",
    });
  }),
);
authRouter.post(
  "/login",
  route(async (req, res) => {
    const input = z
      .object({ email, password: z.string().max(72) })
      .parse(req.body);
    const user = await db.user.findUnique({ where: { email: input.email } });
    if (
      !user ||
      !user.active ||
      !(await bcrypt.compare(input.password, user.passwordHash))
    )
      fail(401, "The email or password is incorrect.");
    if (!user!.verified)
      fail(403, "Please verify your email before signing in. Check your inbox or resend the verification email.");
    await issueSession(user!, res);
    await mergeGuestCart(req, user!.id);
    res.json(
      await db.user.findUnique({ where: { id: user!.id }, select: safeUser }),
    );
  }),
);
authRouter.get(
  "/me",
  route(async (req, res) => {
    res.json(
      req.user
        ? await db.user.findUnique({
            where: { id: req.user.id },
            select: safeUser,
          })
        : null,
    );
  }),
);
authRouter.post(
  "/refresh",
  route(async (req, res) => {
    const token = req.cookies.saphire_refresh;
    if (!token) fail(401, "Please sign in.");
    const session = await db.refreshToken.findUnique({
      where: { tokenHash: hash(token) },
      include: { user: true },
    });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      !session.user.active
    )
      fail(401, "Your session has expired.");
    if (!session!.user.verified)
      fail(403, "Please verify your email before signing in.");
    const claim = await db.refreshToken.updateMany({
      where: { id: session!.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!claim.count) fail(401, "This session has already been refreshed.");
    await issueSession(session!.user, res);
    res.json({ success: true });
  }),
);
authRouter.post(
  "/logout",
  route(async (req, res) => {
    if (req.cookies.saphire_refresh)
      await db.refreshToken.updateMany({
        where: { tokenHash: hash(req.cookies.saphire_refresh) },
        data: { revokedAt: new Date() },
      });
    res.clearCookie("saphire_access", cookieOptions);
    res.clearCookie("saphire_refresh", cookieOptions);
    res.json({ success: true });
  }),
);
authRouter.post(
  "/resend-verification",
  rateLimit({
    windowMs: 60000,
    limit: 1,
    keyGenerator: (req) => hash(String(req.body?.email || "").trim().toLowerCase()),
    message: { error: "Please wait a minute before requesting another verification email." },
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  route(async (req, res) => {
    const input = z.object({ email }).parse(req.body);
    const user = await db.user.findUnique({ where: { email: input.email } });
    if (user?.active && !user.verified)
      await actionToken(user.id, "VERIFY", user.email);
    res.json({
      message: "If this account needs verification, a new email has been queued. Please check your inbox and spam folder.",
    });
  }),
);

authRouter.post(
  "/forgot-password",
  route(async (req, res) => {
    const input = z.object({ email }).parse(req.body);
    const user = await db.user.findUnique({ where: { email: input.email } });
    if (user) await actionToken(user.id, "RESET", user.email);
    res.json({
      message: "If an account exists, a password reset email has been queued.",
    });
  }),
);
authRouter.post(
  "/reset-password",
  route(async (req, res) => {
    const input = z
      .object({ token: z.string().length(64), password })
      .parse(req.body);
    const token = await db.actionToken.findUnique({
      where: { tokenHash: hash(input.token) },
    });
    if (
      !token ||
      token.purpose !== "RESET" ||
      token.usedAt ||
      token.expiresAt < new Date()
    )
      fail(422, "This link is invalid or expired.");
    await db.$transaction(async (tx) => {
      const used = await tx.actionToken.updateMany({
        where: { id: token!.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (!used.count) fail(422, "This link has already been used.");
      await tx.user.update({
        where: { id: token!.userId },
        data: { passwordHash: await bcrypt.hash(input.password, 12) },
      });
      await tx.refreshToken.updateMany({
        where: { userId: token!.userId },
        data: { revokedAt: new Date() },
      });
    });
    res.clearCookie("saphire_access", cookieOptions);
    res.clearCookie("saphire_refresh", cookieOptions);
    res.json({ message: "Your password has been reset. Please sign in." });
  }),
);
authRouter.post(
  "/verify-email",
  route(async (req, res) => {
    const input = z.object({ token: z.string().length(64) }).parse(req.body);
    const token = await db.actionToken.findUnique({
      where: { tokenHash: hash(input.token) },
    });
    if (
      !token ||
      token.purpose !== "VERIFY" ||
      token.usedAt ||
      token.expiresAt < new Date()
    )
      fail(422, "This link is invalid or expired.");
    await db.$transaction(async (tx) => {
      const used = await tx.actionToken.updateMany({
        where: { id: token!.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (!used.count) fail(422, "This link is invalid or expired.");
      await tx.user.update({
        where: { id: token!.userId },
        data: { verified: true },
      });
    });
    res.json({ message: "Your email is verified. You can now sign in." });
  }),
);
authRouter.patch(
  "/profile",
  route(async (req, res) => {
    const id = userId(req);
    const input = z
      .object({
        name: z.string().trim().min(2).max(100),
        phone: z
          .string()
          .regex(/^\+?[0-9\s-]{10,15}$/)
          .optional()
          .or(z.literal("")),
        marketingOptIn: z.boolean().optional(),
      })
      .parse(req.body);
    res.json(
      await db.user.update({ where: { id }, data: input, select: safeUser }),
    );
  }),
);
authRouter.post(
  "/change-password",
  route(async (req, res) => {
    const id = userId(req);
    const input = z
      .object({ currentPassword: z.string().max(72), password })
      .parse(req.body);
    const user = await db.user.findUniqueOrThrow({ where: { id } });
    if (!(await bcrypt.compare(input.currentPassword, user.passwordHash)))
      fail(422, "Your current password is incorrect.");
    await db.$transaction([
      db.user.update({
        where: { id },
        data: { passwordHash: await bcrypt.hash(input.password, 12) },
      }),
      db.refreshToken.updateMany({
        where: { userId: id },
        data: { revokedAt: new Date() },
      }),
    ]);
    res.json({
      message: "Password changed. Other refresh sessions have been revoked.",
    });
  }),
);
authRouter.post(
  "/deletion-request",
  route(async (req, res) => {
    await db.user.update({
      where: { id: userId(req) },
      data: { deletionRequestedAt: new Date() },
    });
    res.json({ message: "Your account deletion request has been recorded." });
  }),
);
