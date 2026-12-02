import nodemailer from "nodemailer";
import { db } from "../db.js";
import type { Prisma, PrismaClient } from "@prisma/client";
export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export async function queueEmail(to: string, subject: string, body: string, client: PrismaClient | Prisma.TransactionClient = db) {
  const html = `<div style="background:#faf8f3;padding:48px;font-family:Georgia,serif;color:#12372a"><h1 style="letter-spacing:8px">SAPHIRE</h1><hr/><h2>${escapeHtml(subject)}</h2>${body}<p>Timeless Elegance. Distinctly Yours.</p></div>`;
  await client.emailEvent.create({ data: { to, subject, html } });
}
export async function deliverEmails() {
  if (!process.env.SMTP_HOST) return;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_PORT === "465",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  for (const event of await db.emailEvent.findMany({
    where: { status: "QUEUED", attempts: { lt: 5 } },
    take: 20,
  })) {
    const claim = await db.emailEvent.updateMany({
      where: { id: event.id, status: "QUEUED" },
      data: { status: "SENDING", attempts: { increment: 1 } },
    });
    if (!claim.count) continue;
    try {
      await transport.sendMail({
        from: process.env.EMAIL_FROM || "Saphire <hello@saphire.cv>",
        to: event.to,
        subject: event.subject,
        html: event.html,
        messageId: `${event.id}@saphire.cv`,
      });
      await db.emailEvent.update({
        where: { id: event.id },
        data: { status: "SENT", sentAt: new Date() },
      });
    } catch {
      await db.emailEvent.update({
        where: { id: event.id },
        data: { status: "QUEUED" },
      });
    }
  }
}
