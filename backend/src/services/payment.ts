import { config } from "../config.js";
import { fail } from "../lib/http.js";
export interface PaymentProvider {
  name: string;
  create(
    amount: number,
  ): Promise<{ status: "PENDING" | "PAID"; reference: string }>;
}
class CashOnDelivery implements PaymentProvider {
  name = "cod";
  async create(_amount: number) {
    return { status: "PENDING" as const, reference: crypto.randomUUID() };
  }
}
class DevelopmentPayment implements PaymentProvider {
  name = "development";
  async create(_amount: number) {
    if (
      config.NODE_ENV === "production" ||
      config.ALLOW_DEV_PAYMENTS !== "true"
    )
      fail(403, "Simulated payments are disabled.");
    return { status: "PAID" as const, reference: `dev_${crypto.randomUUID()}` };
  }
}
export function paymentProvider(method: string): PaymentProvider {
  if (method === "cod") return new CashOnDelivery();
  if (method === "development") return new DevelopmentPayment();
  return fail(422, "This payment provider is not available.");
}
