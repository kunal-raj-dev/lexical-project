import { Router } from "express";
import {
  createScanHandler,
  getScanHandler,
  getEvidenceArtifactHandler,
  getScanClustersHandler,
  generateClusterFixHandler,
  resetFixCacheHandler,
  linkRepositoryHandler,
  getSourceScanStatusHandler
} from "../controllers/scan.controller.js";
import { scanRateLimiter, fixRateLimiter } from "../config/rate-limit.js";

export const scanRouter = Router();

scanRouter.post("/api/v1/scans", scanRateLimiter, createScanHandler);
scanRouter.get("/api/v1/scans/:scanId", getScanHandler);
scanRouter.get("/api/v1/scans/:scanId/clusters", getScanClustersHandler);
scanRouter.post("/api/v1/scans/:scanId/clusters/:clusterId/fix", fixRateLimiter, generateClusterFixHandler);
scanRouter.post("/api/v1/scans/:scanId/link-repo", scanRateLimiter, linkRepositoryHandler);
scanRouter.get("/api/v1/scans/:scanId/source", getSourceScanStatusHandler);
scanRouter.post("/api/v1/dev/fix-cache/reset", resetFixCacheHandler);
scanRouter.get(
  "/api/v1/scans/:scanId/evidence/:type",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  getEvidenceArtifactHandler
);
