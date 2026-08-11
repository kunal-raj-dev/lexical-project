import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

export function errorMiddleware(
  err: Error,
  req: Request & { requestId?: string },
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId || "unknown";

  if (err instanceof AppError) {
    logger.warn({
      requestId,
      code: err.code,
      statusCode: err.statusCode,
      message: err.message,
      path: req.path,
      method: req.method
    }, "Application error occurred");

    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
      requestId
    });
    return;
  }

  logger.error({
    requestId,
    err,
    path: req.path,
    method: req.method
  }, "Unhandled server error");

  res.status(500).json({
    error: "INTERNAL_ERROR",
    message: "An unexpected server error occurred.",
    requestId
  });
}
