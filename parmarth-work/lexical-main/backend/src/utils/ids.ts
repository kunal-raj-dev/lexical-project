import crypto from "node:crypto";

export function generateRequestId(): string {
  return `req_${crypto.randomUUID()}`;
}

export function generatePreflightId(): string {
  return `preflight_${crypto.randomUUID()}`;
}

export function generateScanId(): string {
  return `scan_${crypto.randomUUID()}`;
}
