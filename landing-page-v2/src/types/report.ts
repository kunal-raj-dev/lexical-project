export interface ReportIdentity {
  workflow_id: string;
  repository: string;
  commit_sha: string;
  plan_id?: string;
  patch_id?: string;
}

export interface ReportFinding {
  rule_id: string;
  description: string;
  impact: string;
  target_selector: string;
}

export interface ReportRootCause {
  description: string;
}

export interface ReportSourceLocation {
  file: string;
  start_line: number;
  end_line: number;
  component?: string;
  match_status: string;
}

export interface ReportPatch {
  patch_id: string;
  files_changed: string[];
  unified_diff: string;
  rationale: string;
}

export interface ReportValidationCheck {
  name: string;
  status: "PASS" | "FAIL" | "SKIPPED";
  message: string;
}

export interface ReportValidation {
  status: string;
  checks: ReportValidationCheck[];
}

export interface ReportSandbox {
  status: string;
  verification_reason: string;
}

export interface ReportBeforeAfter {
  rule_id: string;
  target_selector: string;
  before_status: string;
  after_status: string;
}

export interface RemediationReport {
  identity: ReportIdentity;
  finding: ReportFinding;
  root_cause?: ReportRootCause;
  source_location?: ReportSourceLocation;
  patch?: ReportPatch;
  validation?: ReportValidation;
  sandbox_execution?: ReportSandbox;
  before_after?: ReportBeforeAfter;
  final_status: string;
  failure_stage?: string;
  error_message?: string;
}
