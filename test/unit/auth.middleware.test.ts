import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Response, NextFunction } from "express";
import type { AuthedRequest } from "../../src/middleware/auth.middleware";

const mocks = vi.hoisted(() => ({
  verifyAccessToken: vi.fn(),
  sessionFindUnique: vi.fn(),
}));

vi.mock("../../src/services/token.service", () => ({
  verifyAccessToken: mocks.verifyAccessToken,
}));
vi.mock("../../src/utils/prisma", () => ({
  prisma: { session: { findUnique: mocks.sessionFindUnique } },
}));

let requireAuth: typeof import("../../src/middleware/auth.middleware").requireAuth;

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

  ({ requireAuth } = await import("../../src/middleware/auth.middleware"));
});

beforeEach(() => vi.clearAllMocks());

describe("requireAuth", () => {
  it("rejects a revoked session even when the access token is valid", async () => {
    mocks.verifyAccessToken.mockReturnValue({ sub: "user-1", sid: "session-1" });
    mocks.sessionFindUnique.mockResolvedValue({ userId: "user-1", revokedAt: new Date() });
    const next = vi.fn<NextFunction>();
    const req = { headers: { authorization: "Bearer valid-token" } } as AuthedRequest;

    await requireAuth(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: "SESSION_REVOKED" }));
    expect(req.userId).toBeUndefined();
  });

  it("continues for a live session belonging to the token subject", async () => {
    mocks.verifyAccessToken.mockReturnValue({ sub: "user-1", sid: "session-1" });
    mocks.sessionFindUnique.mockResolvedValue({ userId: "user-1", revokedAt: null });
    const next = vi.fn<NextFunction>();
    const req = { headers: { authorization: "Bearer valid-token" } } as AuthedRequest;

    await requireAuth(req, {} as Response, next);

    expect(req.userId).toBe("user-1");
    expect(req.sessionId).toBe("session-1");
    expect(next).toHaveBeenCalledWith();
  });
});
