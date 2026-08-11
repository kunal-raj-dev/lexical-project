import crypto from "node:crypto";

export type FingerprintInput = {
  category: string;
  ruleId: string;
  selectors?: string[];
  route?: string;
  context?: string;
};

export function normalizeSelector(selector: string): string {
  if (!selector) return "";
  return selector
    .trim()
    .replace(/#[a-f0-9-]{8,}/gi, "#*")
    .replace(/\s+/g, " ");
}

export function createFindingFingerprint(input: FingerprintInput): string {
  const selectors = input.selectors || [];
  const normalizedSelectors = selectors
    .map(normalizeSelector)
    .sort()
    .join("|");

  const raw = [
    input.category.toLowerCase(),
    input.ruleId.toLowerCase(),
    normalizedSelectors,
    (input.route || "/").toLowerCase(),
    (input.context || "").toLowerCase()
  ].join("|");

  return crypto
    .createHash("sha256")
    .update(raw)
    .digest("hex")
    .slice(0, 20);
}
