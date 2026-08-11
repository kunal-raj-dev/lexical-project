import rateLimit from "express-rate-limit";
import { env } from "./env.js";

export const preflightRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "RATE_LIMITED",
    message: "Too many preflight inspection requests. Please try again later."
  }
});

export const scanRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: Math.max(Math.floor(env.RATE_LIMIT_MAX_REQUESTS / 2), 30),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "RATE_LIMITED",
    message: "Too many scan job submissions. Please try again later."
  }
});

export const fixRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "RATE_LIMITED",
    message: "Too many AI fix generation requests. Maximum 20 fix requests per hour allowed."
  }
});
