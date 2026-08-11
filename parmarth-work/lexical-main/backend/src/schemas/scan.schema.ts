import { z } from "zod";

export const createScanSchema = z.object({
  url: z.string({
    required_error: "Target URL is required"
  }).trim().min(1, "Target URL cannot be empty").max(2048, "Target URL exceeds maximum length of 2048 characters"),
  device: z.enum(["desktop", "mobile"]).optional().default("desktop")
});

export type CreateScanInput = z.infer<typeof createScanSchema>;
