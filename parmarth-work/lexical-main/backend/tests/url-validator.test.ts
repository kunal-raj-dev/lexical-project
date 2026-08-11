import { describe, expect, it } from "vitest";
import { validateTargetUrl } from "../src/services/url-validator.service.js";
import { DnsResolver } from "../src/services/dns.service.js";

const publicDnsResolver: DnsResolver = async () => [
  { address: "93.184.216.34", family: 4 }
];

const privateIpResolver = (ip: string): DnsResolver => async () => [
  { address: ip, family: 4 }
];

describe("validateTargetUrl Unit Tests", () => {
  it("accepts valid public HTTPS URLs", async () => {
    const result = await validateTargetUrl("https://example.com", publicDnsResolver);
    expect(result.protocol).toBe("https:");
    expect(result.hostname).toBe("example.com");
  });

  it("accepts valid public HTTP URLs", async () => {
    const result = await validateTargetUrl("http://example.org/path?query=1", publicDnsResolver);
    expect(result.protocol).toBe("http:");
    expect(result.hostname).toBe("example.org");
  });

  it("rejects file:// URLs", async () => {
    await expect(validateTargetUrl("file:///etc/passwd", publicDnsResolver)).rejects.toThrow("Only HTTP and HTTPS are allowed");
  });

  it("rejects ftp:// URLs", async () => {
    await expect(validateTargetUrl("ftp://example.com", publicDnsResolver)).rejects.toThrow("Only HTTP and HTTPS are allowed");
  });

  it("rejects URLs with user credentials", async () => {
    await expect(validateTargetUrl("https://admin:secret@example.com", publicDnsResolver)).rejects.toThrow("embedded user credentials are not allowed");
  });

  it("rejects localhost", async () => {
    await expect(validateTargetUrl("http://localhost:3000", publicDnsResolver)).rejects.toThrow("Internal hostname 'localhost' is restricted");
  });

  it("rejects .local hostnames", async () => {
    await expect(validateTargetUrl("http://my-printer.local", publicDnsResolver)).rejects.toThrow("Internal hostname 'my-printer.local' is restricted");
  });

  it("rejects .internal hostnames", async () => {
    await expect(validateTargetUrl("http://metadata.google.internal", publicDnsResolver)).rejects.toThrow("Internal hostname 'metadata.google.internal' is restricted");
  });

  it("rejects loopback IP 127.0.0.1", async () => {
    await expect(validateTargetUrl("http://example.com", privateIpResolver("127.0.0.1"))).rejects.toThrow("private or restricted network IP address");
  });

  it("rejects private IPv4 range 10.0.0.1", async () => {
    await expect(validateTargetUrl("http://example.com", privateIpResolver("10.0.0.1"))).rejects.toThrow("private or restricted network IP address");
  });

  it("rejects private IPv4 range 192.168.1.1", async () => {
    await expect(validateTargetUrl("http://example.com", privateIpResolver("192.168.1.1"))).rejects.toThrow("private or restricted network IP address");
  });

  it("rejects private IPv4 range 172.16.0.1", async () => {
    await expect(validateTargetUrl("http://example.com", privateIpResolver("172.16.0.1"))).rejects.toThrow("private or restricted network IP address");
  });

  it("rejects link-local IP 169.254.169.254", async () => {
    await expect(validateTargetUrl("http://example.com", privateIpResolver("169.254.169.254"))).rejects.toThrow("private or restricted network IP address");
  });

  it("rejects IPv6 loopback ::1", async () => {
    await expect(validateTargetUrl("http://example.com", privateIpResolver("::1"))).rejects.toThrow("private or restricted network IP address");
  });

  it("rejects overlong URLs > 2048 chars", async () => {
    const longUrl = "https://example.com/" + "a".repeat(2050);
    await expect(validateTargetUrl(longUrl, publicDnsResolver)).rejects.toThrow("exceeds maximum length of 2048");
  });
});
