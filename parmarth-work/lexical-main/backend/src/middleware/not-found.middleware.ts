import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors.js";

export function notFoundMiddleware(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError("NOT_FOUND", `Route not found: ${req.method} ${req.path}`, 404));
}
