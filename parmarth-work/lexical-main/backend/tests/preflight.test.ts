import { describe, expect, it, beforeAll, afterAll } from "vitest";
import http from "node:http";
import request from "supertest";
import { app } from "../src/app.js";

describe("POST /api/v1/preflight API Integration Tests", () => {
  let fixtureServer: http.Server;
  let fixturePort: number;

  beforeAll(async () => {
    fixtureServer = http.createServer((req, res) => {
      if (req.url === "/valid") {
        const html = `
          <!doctype html>
          <html lang="en">
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>Fixture Test Page</title>
            </head>
            <body><h1>Test Fixture</h1></body>
          </html>
        `;
        res.writeHead(200, { "content-type": "text/html; charset=UTF-8" });
        res.end(html);
        return;
      }

      if (req.url === "/json") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ message: "Not HTML" }));
        return;
      }

      res.writeHead(404);
      res.end("Not Found");
    });

    await new Promise<void>((resolve) => {
      fixtureServer.listen(0, "127.0.0.1", () => {
        const addr = fixtureServer.address();
        if (addr && typeof addr === "object") {
          fixturePort = addr.port;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
  });

  it("returns 400 when URL body is missing", async () => {
    const response = await request(app)
      .post("/api/v1/preflight")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty("error", "INVALID_URL");
    expect(response.body).toHaveProperty("requestId");
  });

  it("returns 403 when localhost or private target is requested", async () => {
    const response = await request(app)
      .post("/api/v1/preflight")
      .send({ url: "http://localhost:3000" });

    expect(response.status).toBe(403);
    expect(response.body).toHaveProperty("error", "INTERNAL_HOSTNAME_BLOCKED");
  });

  it("returns 400 when non-HTTP scheme file:///etc/passwd is requested", async () => {
    const response = await request(app)
      .post("/api/v1/preflight")
      .send({ url: "file:///etc/passwd" });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty("error", "UNSUPPORTED_PROTOCOL");
  });
});
