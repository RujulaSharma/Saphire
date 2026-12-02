import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "../db.js";
import { config } from "../config.js";
import { fail } from "../lib/http.js";
import { queueEmail } from "./email.js";

const purpose = "VERIFY_OTP";
const lifetime = 10 * 60000;
const invalidCode = "This code is incorrect, expired, or has too many attempts. Request a new code.";
const digest = (userId: string, salt: string, code: string) =>
  createHmac("sha256", config.JWT_SECRET).update(`${userId}:${salt}:${code}`).digest("hex");

export async function sendVerificationCode(userId: string) {
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.active || user.verified) return;
    const recent = await tx.actionToken.findFirst({
      where: { userId, purpose, expiresAt: { gt: new Date(Date.now() + lifetime - 60000) } },
    });
    if (recent) fail(429, "Please wait 60 seconds before requesting a new code.");
    const code = randomInt(0, 1000000).toString().padStart(6, "0");
    const salt = randomBytes(16).toString("hex");
    await tx.actionToken.updateMany({
      where: { userId, purpose: { in: [purpose, "VERIFY"] }, usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.actionToken.create({ data: {
      userId, purpose, tokenHash: `${salt}:${digest(userId, salt, code)}`,
      expiresAt: new Date(Date.now() + lifetime),
    } });
    await queueEmail(user.email, "Your Saphire verification code",
      `<p>Your verification code is <strong>${code}</strong>.</p><p>Enter this code on Saphire to verify your email. It expires in 10 minutes. Do not share it with anyone.</p>`, tx);
  }, { isolationLevel: "Serializable" });
}

export async function verifyEmailCode(email: string, code: string) {
  // Return the failure from the transaction so failed attempts are committed.
  const verified = await db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { email } });
    if (!user?.active || user.verified) return false;
    const token = await tx.actionToken.findFirst({
      where: { userId: user.id, purpose, usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } },
      orderBy: { expiresAt: "desc" },
    });
    if (!token) return false;
    const claim = await tx.actionToken.updateMany({
      where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } },
      data: { attempts: { increment: 1 } },
    });
    if (!claim.count) return false;
    const [salt, expected] = token.tokenHash.split(":");
    if (!salt || !expected || expected.length !== 64 ||
        !timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(digest(user.id, salt, code), "hex"))) return false;
    await tx.actionToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
    await tx.user.update({ where: { id: user.id }, data: { verified: true } });
    return true;
  });
  if (!verified) fail(422, invalidCode);
}
