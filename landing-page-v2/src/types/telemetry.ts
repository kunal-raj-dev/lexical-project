import type { RemediationReport } from './report';

export type TelemetryStage =
  | 'INITIALIZING'
  | 'REPOSITORY_ACQUISITION'
  | 'ROOT_CAUSE_CLUSTERING'
  | 'SOURCE_INTELLIGENCE'
  | 'PATCH_PLANNING'
  | 'PATCH_GENERATION'
  | 'PATCH_VALIDATION'
  | 'SANDBOX_VERIFICATION'
  | 'COMPLETED'
  | 'FAILED';

export type TelemetryEventType =
  | 'WORKFLOW_QUEUED'
  | 'WORKFLOW_STARTED'
  | 'STAGE_STARTED'
  | 'STAGE_PROGRESS'
  | 'STAGE_COMPLETED'
  | 'STAGE_FAILED'
  | 'WORKFLOW_COMPLETED'
  | 'WORKFLOW_FAILED';

export interface RemediationEvent {
  event_id: string;
  workflow_id: string;
  sequence: number;
  timestamp: string;
  event_type: TelemetryEventType;
  stage: TelemetryStage;
  stage_index: number;
  total_stages: number;
  message: string;
  metadata?: Record<string, any>;
  final_status?: string | null;
  error_code?: string | null;
}

export interface TelemetryState {
  workflowId: string | null;
  status: 'IDLE' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  currentStage: TelemetryStage;
  stageIndex: number;
  totalStages: number;
  events: RemediationEvent[];
  error: string | null;
  finalStatus: string | null;
  report: RemediationReport | null;
}

export interface StageInfo {
  id: TelemetryStage;
  name: string;
  description: string;
  index: number;
}

export const CANONICAL_STAGES: StageInfo[] = [
  { id: 'REPOSITORY_ACQUISITION', name: 'Repository Acquisition', description: 'Cloning snapshot & verifying commit SHA', index: 1 },
  { id: 'ROOT_CAUSE_CLUSTERING', name: 'Root-Cause Clustering', description: 'Grouping identical runtime violations', index: 2 },
  { id: 'SOURCE_INTELLIGENCE', name: 'Source Intelligence', description: 'Mapping component TSX AST & lines', index: 3 },
  { id: 'PATCH_PLANNING', name: 'Patch Planning', description: 'Establishing safety & file constraints', index: 4 },
  { id: 'PATCH_GENERATION', name: 'AI Patch Generation', description: 'Generating constrained unified diff', index: 5 },
  { id: 'PATCH_VALIDATION', name: 'Deterministic Validation', description: 'Independent AST syntax & bounds check', index: 6 },
  { id: 'SANDBOX_VERIFICATION', name: 'Sandbox Verification', description: 'Axe-core runtime re-scan & verification', index: 7 },
];
