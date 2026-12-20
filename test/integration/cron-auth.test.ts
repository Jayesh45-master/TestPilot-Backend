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
  process.env.CRON_SECRET = "";

  app = (await import("../../src/app")).default;
});

describe("cron cleanup authentication", () => {
  it("rejects requests when the configured secret is empty", async () => {
    const response = await request(app).get("/internal/cron/cleanup");

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("unauthorized");
  });
});
