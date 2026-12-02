import { Prisma, OrderStatus } from "@prisma/client";
import { db } from "../db.js";
import { fail } from "../lib/http.js";
export const orderInclude = {
  items: true,
  history: { orderBy: { createdAt: "asc" as const } },
  payment: { include: { refunds: true } },
  shipment: true,
  returns: true,
} satisfies Prisma.OrderInclude;
export const transitions: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: ["RETURN_REQUESTED"],
  CANCELLED: ["REFUNDED"],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};
export async function changeOrderStatus(
  id: string,
  status: OrderStatus,
  actorId: string,
  note?: string,
) {
  return db.$transaction(
    async (tx) => {
      const order = await tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
      });
      if (!transitions[order.status].includes(status))
        fail(422, `Cannot change ${order.status} to ${status}.`);
      if (
        status === "REFUNDED" &&
        order.payment?.status === "PAID" &&
        order.payment.provider !== "development"
      )
        fail(
          422,
          "A verified external refund is required before this order can be marked refunded.",
        );
      if (["CANCELLED", "RETURNED"].includes(status))
        for (const item of order.items) {
          const inv = await tx.inventory.update({
            where: { variantId: item.variantId },
            data: { quantity: { increment: item.quantity } },
          });
          await tx.inventoryMovement.create({
            data: {
              inventoryId: inv.id,
              delta: item.quantity,
              reason: `${status}: ${order.number}`,
              actorId,
            },
          });
        }
      if (status === "CANCELLED" && order.payment?.status === "PAID")
        await tx.refund.create({
          data: {
            paymentId: order.payment.id,
            amount: order.total,
            reason: "Order cancelled",
          },
        });
      if (status === "REFUNDED" && order.payment) {
        await tx.payment.update({
          where: { id: order.payment.id },
          data: { status: "REFUNDED" },
        });
        await tx.refund.updateMany({
          where: { paymentId: order.payment.id },
          data: { status: "COMPLETED" },
        });
      }
      const result = await tx.order.update({
        where: { id },
        data: { status, history: { create: { status, note } } },
        include: orderInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: `order.${status.toLowerCase()}`,
          entity: "Order",
          entityId: id,
        },
      });
      if (order.userId)
        await tx.notification.create({
          data: {
            userId: order.userId,
            title: `Order ${order.number}`,
            body: `Your order is now ${status.toLowerCase().replaceAll("_", " ")}.`,
          },
        });
      return result;
    },
    { isolationLevel: "Serializable" },
  );
}
