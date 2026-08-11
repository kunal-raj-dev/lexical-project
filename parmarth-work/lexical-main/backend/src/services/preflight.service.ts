import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { generatePreflightId } from "../utils/ids.js";
import { DnsResolver, productionDnsResolver } from "./dns.service.js";
import { validateTargetUrl } from "./url-validator.service.js";
import { readBoundedResponse } from "./response-reader.service.js";
import { PreflightResponse } from "../dto/preflight.dto.js";

export async function executePreflight(
  rawUrl: string,
  requestId: string,
  dnsResolver: DnsResolver = productionDnsResolver
): Promise<PreflightResponse> {
  const startTime = Date.now();
  const preflightId = generatePreflightId();

  const initialUrl = await validateTargetUrl(rawUrl, dnsResolver);

  let currentUrl = initialUrl;
  const redirectChain: string[] = [];
  let securityWarning: string | undefined = undefined;

  let finalResponse: Response | null = null;
  let finalUrl = initialUrl;

  for (let redirectIndex = 0; redirectIndex <= env.MAX_REDIRECTS; redirectIndex++) {
    // Validate target URL and resolved IP BEFORE making each network hop
    await validateTargetUrl(currentUrl.toString(), dnsResolver);

    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, env.PREFLIGHT_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": env.USER_AGENT,
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        }
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new AppError("TIMEOUT", `Preflight connection timed out after ${env.PREFLIGHT_TIMEOUT_MS}ms`, 504);
      }
      throw new AppError("TARGET_HTTP_ERROR", `Failed to connect to target URL: ${error instanceof Error ? error.message : "Network error"}`, 502);
    } finally {
      clearTimeout(timeout);
    }

    const isRedirect = [301, 302, 303, 307, 308].includes(response.status);

    if (!isRedirect) {
      finalResponse = response;
      finalUrl = currentUrl;
      break;
    }

    const location = response.headers.get("location");
    if (!location) {
      throw new AppError("TARGET_HTTP_ERROR", "Target returned redirect status without a Location header", 502);
    }

    const nextUrl = new URL(location, currentUrl);

    if (currentUrl.protocol === "https:" && nextUrl.protocol === "http:") {
      securityWarning = "Security Warning: Redirect chain downgraded connection from HTTPS to unencrypted HTTP";
    }

    redirectChain.push(nextUrl.toString());
    currentUrl = nextUrl;
  }

  if (!finalResponse) {
    throw new AppError("TOO_MANY_REDIRECTS", `Target exceeded maximum allowed redirect limit of ${env.MAX_REDIRECTS}`, 502);
  }

  if (finalResponse.status >= 400) {
    throw new AppError("TARGET_HTTP_ERROR", `Target URL returned HTTP error status ${finalResponse.status}`, 502);
  }

  const readResult = await readBoundedResponse(finalResponse, env.MAX_RESPONSE_BYTES, env.MAX_HTML_LENGTH);
  const latencyMs = Date.now() - startTime;

  if (!readResult.isHtml) {
    throw new AppError("NON_HTML_CONTENT", `Target URL returned non-HTML content type (${readResult.contentType || "unknown"})`, 415);
  }

  return {
    requestId,
    preflightId,
    status: "READY",
    target: {
      originalUrl: initialUrl.toString(),
      finalUrl: finalUrl.toString(),
      host: finalUrl.hostname,
      protocol: finalUrl.protocol as "http:" | "https:"
    },
    connection: {
      https: finalUrl.protocol === "https:",
      statusCode: finalResponse.status,
      latencyMs,
      redirectCount: redirectChain.length,
      redirectChain
    },
    document: {
      isHtml: readResult.isHtml,
      contentType: readResult.contentType,
      declaredContentLength: readResult.declaredContentLength,
      receivedBytes: readResult.receivedBytes,
      title: readResult.metadata.title,
      language: readResult.metadata.language,
      charset: readResult.metadata.charset,
      viewport: readResult.metadata.viewport,
      canonical: readResult.metadata.canonical,
      robots: readResult.metadata.robots,
      generator: readResult.metadata.generator
    },
    security: {
      schemeAllowed: true,
      hostnameAllowed: true,
      resolvedPublicIp: true,
      safeToScan: true,
      warning: securityWarning
    }
  };
}
