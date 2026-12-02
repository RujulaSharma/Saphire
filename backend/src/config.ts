import "dotenv/config";
import { z } from "zod";
export const config = z
  .object({
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    PORT: z.coerce.number().default(4100),
    FRONTEND_URL: z.string().url().default("http://localhost:3000"),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    ALLOW_DEV_PAYMENTS: z.string().default("false"),
  })
  .parse(process.env);
if (config.NODE_ENV === "production" && config.ALLOW_DEV_PAYMENTS === "true")
  throw new Error("Development payments cannot be enabled in production.");
