import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";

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

  app = (await import("../../src/app")).default;
});

describe("GET /v1/model/manifest", () => {
  it("returns the public model manifest", async () => {
    const response = await request(app).get("/v1/model/manifest");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^application\/json/);
    expect(response.headers["cache-control"]).toBe("public, max-age=300");
    expect(response.body.models[0].id).toBe("decision-llm");
    expect(response.body.models[0].url).toBe("https://pub-0e006ef62eec4536a8a0a27dce517ace.r2.dev/gemma-4-E2B-it.litertlm");
    expect(response.body.models[0].sizeBytes).toBe(2481831936);
    expect(response.body.models[0].sha256).toMatch(/^[a-f0-9]{64}$/);
    const srcManifest = fs.readFileSync(path.resolve(process.cwd(), "src/static/model-manifest.json"), "utf8");
    const staticManifest = fs.readFileSync(path.resolve(process.cwd(), "static/model-manifest.json"), "utf8");
    expect(JSON.parse(srcManifest)).toEqual(response.body);
    expect(JSON.parse(staticManifest)).toEqual(response.body);
  });
});
