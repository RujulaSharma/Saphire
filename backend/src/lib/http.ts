import type { Request, Response, NextFunction, RequestHandler } from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const route =
  (
    fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
export const fail = (status: number, message: string): never => {
  throw new ApiError(status, message);
};
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof ZodError) {
    res
      .status(422)
      .json({
        error: error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      });
    return;
  }
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      res
        .status(409)
        .json({ error: "This record already exists. Please try again." });
      return;
    }
    if (error.code === "P2025") {
      res.status(404).json({ error: "The requested record was not found." });
      return;
    }
    if (error.code === "P2034") {
      res
        .status(409)
        .json({
          error: "Availability changed. Please review your bag and try again.",
        });
      return;
    }
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
}
