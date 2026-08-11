import { ScanStatus } from "../types/status.types.js";

export type CreateScanResponse = {
  requestId: string;
  scanId: string;
  status: ScanStatus;
  url: string;
  createdAt: string;
};
