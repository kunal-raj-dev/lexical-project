import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("GET /health API Integration Tests", () => {
  it("returns status 200 and healthy service status JSON", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("status", "healthy");
    expect(response.body).toHaveProperty("service", "accessifix-backend");
    expect(response.body).toHaveProperty("version");
    expect(response.body).toHaveProperty("uptimeSeconds");
    expect(response.body).toHaveProperty("timestamp");
  });

  it("attaches server-generated X-Request-ID response header", async () => {
    const response = await request(app).get("/health");
    expect(response.headers["x-request-id"]).toMatch(/^req_[a-f0-9-]+$/);
  });
});
