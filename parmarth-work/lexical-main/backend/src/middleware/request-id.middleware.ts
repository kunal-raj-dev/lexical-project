import { Request, Response, NextFunction } from "express";
import { generateRequestId } from "../utils/ids.js";

export interface RequestWithId extends Request {
  requestId?: string;
}

export function requestIdMiddleware(req: RequestWithId, res: Response, next: NextFunction): void {
  const requestId = generateRequestId();
  req.requestId = requestId;
  res.setHeader("X-Request-ID", requestId);
  next();
}
