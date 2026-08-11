import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";

const server = app.listen(env.PORT, () => {
  logger.info({
    port: env.PORT,
    environment: env.NODE_ENV,
    frontendOrigin: env.FRONTEND_ORIGIN
  }, `AccessiFix Backend Engine initialized and listening on port ${env.PORT}`);
});

process.on("SIGTERM", () => {
  logger.info("SIGTERM signal received: Closing HTTP server gracefully");
  server.close(() => {
    logger.info("HTTP server closed");
    process.exit(0);
  });
});
