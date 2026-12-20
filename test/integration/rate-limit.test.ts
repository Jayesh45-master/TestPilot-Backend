import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";

let app: Express;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  process.env.JWT_ACCESS_SECRET = "test-jwt-secret-long-enough";
  process.env.CODE_PEPPER = "test-code-pepper-long-enough";
  process.env.SMTP_HOST = "localhost";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_USER = "test";
  process.env.SMTP_PASS = "test";
  process.env.MAIL_FROM = "TestPilot <test@example.com>";
  process.env.SIGNUP_LIMIT_PER_HOUR = "1";

  app = (await import("../../src/app")).default;
});

describe("signup rate limit", () => {
  it("uses the configured limit and returns a JSON 429 response", async () => {
    const first = await request(app).post("/v1/auth/signup").send({});
    const limited = await request(app).post("/v1/auth/signup").send({});

    expect(first.status).toBe(422);
    expect(limited.status).toBe(429);
    expect(limited.headers["content-type"]).toMatch(/^application\/json/);
    expect(limited.body.error).toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSec: 3600,
    });
  });
});
