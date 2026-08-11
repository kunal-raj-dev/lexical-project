import ipaddr from "ipaddr.js";
import { AppError } from "../utils/errors.js";
import { DnsResolver, productionDnsResolver } from "./dns.service.js";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "host.docker.internal",
  "database",
  "redis",
  "internal-service",
  "printer.local"
]);

function isBlockedIp(address: string): boolean {
  try {
    const parsed = ipaddr.parse(address);
    const range = parsed.range();

    return [
      "private",
      "loopback",
      "linkLocal",
      "uniqueLocal",
      "carrierGradeNat",
      "unspecified",
      "reserved",
      "broadcast",
      "multicast"
    ].includes(range);
  } catch {
    // If IP address fails parsing, block it conservatively
    return true;
  }
}

export async function validateTargetUrl(
  rawUrl: string,
  dnsResolver: DnsResolver = productionDnsResolver
): Promise<URL> {
  if (!rawUrl || rawUrl.trim().length === 0) {
    throw new AppError("INVALID_URL", "Target URL is required", 400);
  }

  const trimmed = rawUrl.trim();

  if (trimmed.length > 2048) {
    throw new AppError("INVALID_URL", "Target URL exceeds maximum length of 2048 characters", 400);
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("INVALID_URL", "Target URL is not a valid URL structure", 400);
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new AppError(
      "UNSUPPORTED_PROTOCOL",
      `Protocol '${parsed.protocol}' is not supported. Only HTTP and HTTPS are allowed.`,
      400
    );
  }

  if (parsed.username || parsed.password) {
    throw new AppError("CREDENTIALS_DISALLOWED", "URLs containing embedded user credentials are not allowed", 400);
  }

  const hostname = parsed.hostname.toLowerCase();

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new AppError(
      "INTERNAL_HOSTNAME_BLOCKED",
      `Internal hostname '${hostname}' is restricted from scanning`,
      403
    );
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dnsResolver(hostname);
  } catch {
    throw new AppError("HOST_UNRESOLVABLE", `Hostname '${hostname}' could not be resolved via DNS`, 422);
  }

  if (!addresses || addresses.length === 0) {
    throw new AppError("HOST_UNRESOLVABLE", `Hostname '${hostname}' resolved to no active IP addresses`, 422);
  }

  for (const entry of addresses) {
    if (isBlockedIp(entry.address)) {
      throw new AppError(
        "PRIVATE_IP_BLOCKED",
        `Target resolves to a private or restricted network IP address (${entry.address})`,
        403
      );
    }
  }

  parsed.hash = "";
  return parsed;
}
