import { Request, Response, NextFunction } from "express";
import { preflightRequestSchema } from "../schemas/preflight.schema.js";
import { executePreflight } from "../services/preflight.service.js";
import { AppError } from "../utils/errors.js";

export async function preflightHandler(
  req: Request & { requestId?: string },
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parseResult = preflightRequestSchema.safeParse(req.body);

    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      throw new AppError("INVALID_URL", issue?.message || "Invalid URL request body", 400);
    }

    const { url } = parseResult.data;
    const requestId = req.requestId || "unknown";

    const preflightResult = await executePreflight(url, requestId);

    res.status(200).json(preflightResult);
  } catch (error) {
    next(error);
  }
}
