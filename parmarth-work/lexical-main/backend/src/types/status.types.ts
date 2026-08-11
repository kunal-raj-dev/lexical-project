export const ScanStatus = {
  CREATED: "CREATED",
  SCANNING: "SCANNING",
  ANALYZING: "ANALYZING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED"
} as const;

export type ScanStatus = typeof ScanStatus[keyof typeof ScanStatus];

export const ScanStage = {
  VALIDATING: "VALIDATING",
  NAVIGATING: "NAVIGATING",
  CAPTURING_EVIDENCE: "CAPTURING_EVIDENCE",
  RUNNING_AXE: "RUNNING_AXE",
  RUNNING_SEO: "RUNNING_SEO",
  RUNNING_LIGHTHOUSE: "RUNNING_LIGHTHOUSE",
  SAVING_RESULTS: "SAVING_RESULTS"
} as const;

export type ScanStage = typeof ScanStage[keyof typeof ScanStage];
