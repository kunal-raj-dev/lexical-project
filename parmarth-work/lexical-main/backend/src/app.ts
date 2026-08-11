import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { logger } from "./utils/logger.js";
import { corsMiddleware } from "./config/cors.js";
import { requestIdMiddleware } from "./middleware/request-id.middleware.js";
import { errorMiddleware } from "./middleware/error.middleware.js";
import { notFoundMiddleware } from "./middleware/not-found.middleware.js";
import { healthRouter } from "./routes/health.routes.js";
import { preflightRouter } from "./routes/preflight.routes.js";
import { scanRouter } from "./routes/scan.routes.js";

export const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);
app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));
app.use(requestIdMiddleware);

app.use(
  pinoHttp({
    logger,
    customProps: (req: any) => ({
      requestId: req.requestId
    }),
    autoLogging: {
      ignore: (req: any) => req.url === "/health"
    }
  })
);

app.use(healthRouter);
app.use(preflightRouter);
app.use(scanRouter);

app.use(notFoundMiddleware);
app.use(errorMiddleware);
