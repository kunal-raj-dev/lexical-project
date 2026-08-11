import * as cheerio from "cheerio";
import { AppError } from "../utils/errors.js";

export type BoundedReadResult = {
  bodyBuffer: Buffer;
  declaredContentLength?: number;
  receivedBytes: number;
  isHtml: boolean;
  contentType?: string;
  metadata: {
    title?: string;
    language?: string;
    charset?: string;
    viewport?: string;
    canonical?: string;
    robots?: string;
    generator?: string;
  };
};

export async function readBoundedResponse(
  response: Response,
  maxBytes: number,
  maxHtmlLength: number
): Promise<BoundedReadResult> {
  const contentType = response.headers.get("content-type") || undefined;
  const isHtml = Boolean(contentType && contentType.toLowerCase().includes("text/html"));

  const declaredHeader = response.headers.get("content-length");
  let declaredContentLength: number | undefined = undefined;

  if (declaredHeader) {
    const parsedLength = parseInt(declaredHeader, 10);
    if (!isNaN(parsedLength) && parsedLength > 0) {
      declaredContentLength = parsedLength;
      if (parsedLength > maxBytes) {
        throw new AppError("PAGE_TOO_LARGE", `Declared response size (${parsedLength} bytes) exceeds limit of ${maxBytes} bytes`, 413);
      }
    }
  }

  if (!response.body) {
    return {
      bodyBuffer: Buffer.alloc(0),
      declaredContentLength,
      receivedBytes: 0,
      isHtml,
      contentType,
      metadata: {}
    };
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let receivedBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      const chunk = Buffer.from(value);
      receivedBytes += chunk.length;

      if (receivedBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new AppError("PAGE_TOO_LARGE", `Response body size exceeded maximum limit of ${maxBytes} bytes`, 413);
      }

      chunks.push(chunk);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }

  const bodyBuffer = Buffer.concat(chunks);
  const metadata: BoundedReadResult["metadata"] = {};

  if (isHtml && bodyBuffer.length > 0) {
    try {
      const htmlText = bodyBuffer.toString("utf-8", 0, Math.min(bodyBuffer.length, maxHtmlLength));
      const $ = cheerio.load(htmlText);

      metadata.title = $("title").first().text().trim() || undefined;
      metadata.language = $("html").attr("lang")?.trim() || undefined;
      metadata.charset = $("meta[charset]").attr("charset")?.trim() ||
        $('meta[http-equiv="Content-Type"]').attr("content")?.split("charset=")[1]?.trim() || undefined;
      metadata.viewport = $('meta[name="viewport"]').attr("content")?.trim() || undefined;
      metadata.canonical = $('link[rel="canonical"]').attr("href")?.trim() || undefined;
      metadata.robots = $('meta[name="robots"]').attr("content")?.trim() || undefined;
      metadata.generator = $('meta[name="generator"]').attr("content")?.trim() || undefined;
    } catch {
      // Non-fatal if HTML metadata parsing encounters corrupted markup
    }
  }

  return {
    bodyBuffer,
    declaredContentLength,
    receivedBytes,
    isHtml,
    contentType,
    metadata
  };
}
