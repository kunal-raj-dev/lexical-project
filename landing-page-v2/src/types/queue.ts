import type { RemediationReport } from './report';

// ──────────────────────────────────────────────────────
// Enums — mirrors engine/queue/models.py
// ──────────────────────────────────────────────────────

export const FindingStatus = {
  DISCOVERED: 'DISCOVERED',
  QUEUED: 'QUEUED',
  RUNNING: 'RUNNING',
  VERIFIED: 'VERIFIED',
  NOT_VERIFIED: 'NOT_VERIFIED',
  SKIPPED: 'SKIPPED',
  BLOCKED: 'BLOCKED',
} as const;

export type FindingStatus = (typeof FindingStatus)[keyof typeof FindingStatus];

export const QueueStatus = {
  CREATED: 'CREATED',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;

export type QueueStatus = (typeof QueueStatus)[keyof typeof QueueStatus];

export const BatchStatus = {
  ALL_VERIFIED: 'ALL_VERIFIED',
  PARTIALLY_VERIFIED: 'PARTIALLY_VERIFIED',
  NONE_VERIFIED: 'NONE_VERIFIED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;

export type BatchStatus = (typeof BatchStatus)[keyof typeof BatchStatus];

// ──────────────────────────────────────────────────────
// Models — mirrors engine/queue/models.py
// ──────────────────────────────────────────────────────

/** Canonical unit of accessibility work enqueued into a RemediationQueue. */
export interface CanonicalFinding {
  finding_id: string;
  rule_id: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  selectors: string[];
  html_snippets: string[];
  instance_count: number;
  source_file?: string | null;
  source_component?: string | null;
  status: FindingStatus;
  retry_count: number;
  remediation_workflow_id?: string | null;
  report_id?: string | null;
  error_message?: string | null;
  block_reason?: string | null;
}

/** High-level aggregation report for queue execution. */
export interface RemediationBatchReport {
  batch_id: string;
  queue_id: string;
  repository: string;
  base_commit_sha: string;
  final_working_sha: string;
  aggregate_status: BatchStatus;
  total_findings: number;
  verified_count: number;
  failed_count: number;
  skipped_count: number;
  blocked_count: number;
  findings: CanonicalFinding[];
  /** Map of finding_id -> serialized RemediationReport */
  reports: Record<string, RemediationReport>;
  created_at: string;
  completed_at?: string | null;
}

// ──────────────────────────────────────────────────────
// API Contract — mirrors engine/api/queues.py
// ──────────────────────────────────────────────────────

/** Request body for POST /api/v1/queues */
export interface CreateQueueRequest {
  repository_url: string;
  base_commit_sha: string;
  findings: QueueFindingInput[];
  async_mode?: boolean;
  max_retries_per_finding?: number;
}

/** Input finding shape matching engine/models/finding.py Finding model. */
export interface QueueFindingInput {
  source: string;
  category: string;
  rule_id: string;
  title: string;
  description: string;
  severity: string;
  selectors: string[];
  html_snippets?: string[];
  help_url?: string | null;
}

/** Response from POST /api/v1/queues and GET /api/v1/queues/{queue_id} */
export interface QueueResponse {
  queue_id: string;
  status: QueueStatus;
  total_findings: number;
  verified_count: number;
  failed_count: number;
  current_index: number;
  batch_report?: RemediationBatchReport | null;
}

// ──────────────────────────────────────────────────────
// Frontend batch state machine
// ──────────────────────────────────────────────────────

export type BatchWorkflowState =
  | 'IDLE'
  | 'CREATING'
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';
