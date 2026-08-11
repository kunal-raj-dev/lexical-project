import { pino } from "pino";
import { env } from "../config/env.js";

export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: "accessifix-backend",
    version: env.VERSION
  },
  timestamp: pino.stdTimeFunctions.isoTime
});
