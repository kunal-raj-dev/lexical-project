import { z } from "zod";

export const preflightRequestSchema = z.object({
  url: z.string({
    required_error: "Target URL is required"
  }).trim().min(1, "Target URL cannot be empty").max(2048, "Target URL exceeds maximum length of 2048 characters")
});

export type PreflightRequestInput = z.infer<typeof preflightRequestSchema>;
