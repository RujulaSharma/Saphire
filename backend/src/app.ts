import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { config } from "./config.js";
import { authenticate } from "./middleware/auth.js";
import { errorHandler, ApiError } from "./lib/http.js";
import { authRouter } from "./routes/auth.js";
import { catalogRouter } from "./routes/catalog.js";
import { shoppingRouter } from "./routes/shopping.js";
import { orderRouter } from "./routes/orders.js";
import { adminRouter } from "./routes/admin.js";
import { reportsRouter } from "./routes/reports.js";
import { openapi } from "./openapi.js";
export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: config.FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
if (config.NODE_ENV !== "test")
  app.use(
    pinoHttp({
      redact: [
        "req.headers.cookie",
        "req.headers.authorization",
        "res.headers.set-cookie",
      ],
      serializers: {
        req: (req) => ({ method: req.method, url: req.url?.split("?")[0] }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: config.NODE_ENV === "test" ? 5000 : 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    if (req.headers["x-saphire-client"] !== "storefront") {
      res.status(403).json({ error: "Missing CSRF protection header." });
      return;
    }
    const origin = req.headers.origin;
    if (
      origin &&
      origin !== config.FRONTEND_URL &&
      !(config.NODE_ENV !== "production" && origin === "http://127.0.0.1:3000")
    ) {
      res.status(403).json({ error: "Untrusted request origin." });
      return;
    }
  }
  next();
});
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "saphire-api" });
});
app.use("/api", authenticate);
app.use("/api/auth", authRouter);
app.use("/api", catalogRouter, shoppingRouter);
app.use("/api/orders", orderRouter);
app.use("/api/admin", adminRouter, reportsRouter);
app.get("/api/openapi.json", (_req, res) => {
  res.json(openapi);
});
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.use((_req, _res, next) =>
  next(new ApiError(404, "This endpoint does not exist.")),
);
app.use(
  (
    error: unknown,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (
      error instanceof Error &&
      "status" in error &&
      !(error instanceof ApiError)
    ) {
      errorHandler(
        new ApiError(Number(error.status), error.message),
        req,
        res,
        next,
      );
      return;
    }
    errorHandler(error, req, res, next);
  },
);
