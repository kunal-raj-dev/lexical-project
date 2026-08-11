import { Request, Response } from "express";
import { env } from "../config/env.js";

const startTime = Date.now();

export function getHealthHandler(_req: Request, res: Response): void {
  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

  res.status(200).json({
    status: "healthy",
    service: "accessifix-backend",
    version: env.VERSION,
    uptimeSeconds,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
}
