export type PreflightResponse = {
  requestId: string;
  preflightId: string;
  status: "READY" | "FAILED";

  target: {
    originalUrl: string;
    finalUrl: string;
    host: string;
    protocol: "http:" | "https:";
  };

  connection: {
    https: boolean;
    statusCode: number;
    latencyMs: number;
    redirectCount: number;
    redirectChain: string[];
  };

  document: {
    isHtml: boolean;
    contentType?: string;
    declaredContentLength?: number;
    receivedBytes: number;
    title?: string;
    language?: string;
    charset?: string;
    viewport?: string;
    canonical?: string;
    robots?: string;
    generator?: string;
  };

  security: {
    schemeAllowed: boolean;
    hostnameAllowed: boolean;
    resolvedPublicIp: boolean;
    safeToScan: boolean;
    warning?: string;
  };
};
