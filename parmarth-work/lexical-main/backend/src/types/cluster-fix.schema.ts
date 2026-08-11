import { z } from "zod";

export const ClusterFixSchema = z.object({
  title: z.string().max(160),
  explanation: z.string().max(1200),
  fixType: z.enum([
    "manual_markup_update",
    "attribute_addition",
    "resource_optimization",
    "head_metadata_addition"
  ]),
  confidence: z.number().min(0).max(1),
  beforeCode: z.string().max(5000),
  afterCode: z.string().max(5000),
  remediationSteps: z.array(z.string().max(500)).max(8),
  limitations: z.array(z.string().max(500)).max(8)
});

export type ClusterFixRecommendation = z.infer<typeof ClusterFixSchema>;
