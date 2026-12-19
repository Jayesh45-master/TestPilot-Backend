import { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/errors";
import { logger } from "../utils/logger";

export function errorMiddleware(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        fields: err.fields,
        retryAfterSec: err.retryAfterSec,
      },
      ...err.extraData,
    });
  }

  logger.error({ err, requestId: res.getHeader("X-Request-Id") }, "unhandled error");
  res.status(500).json({
    error: { code: "INTERNAL", message: "Something went wrong on our side. Try again." },
  });
}
