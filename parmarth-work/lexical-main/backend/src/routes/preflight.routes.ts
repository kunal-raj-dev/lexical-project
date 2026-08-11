import { Router } from "express";
import { preflightHandler } from "../controllers/preflight.controller.js";
import { preflightRateLimiter } from "../config/rate-limit.js";

export const preflightRouter = Router();

preflightRouter.post("/api/v1/preflight", preflightRateLimiter, preflightHandler);
