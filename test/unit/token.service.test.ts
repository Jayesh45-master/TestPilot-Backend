import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";

const mocks = vi.hoisted(() => ({
  prisma: {
    refreshToken: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    session: {
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("../../src/utils/prisma", () => ({ prisma: mocks.prisma }));

let rotateRefreshToken: typeof import("../../src/services/token.service").rotateRefreshToken;
let signAccessToken: typeof import("../../src/services/token.service").signAccessToken;
let verifyAccessToken: typeof import("../../src/services/token.service").verifyAccessToken;

const transaction = {
  refreshToken: {
    updateMany: vi.fn(),
    create: vi.fn(),
  },
  session: {
    update: vi.fn(),
  },
};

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

  const service = await import("../../src/services/token.service");
  rotateRefreshToken = service.rotateRefreshToken;
  signAccessToken = service.signAccessToken;
  verifyAccessToken = service.verifyAccessToken;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.prisma.$transaction.mockImplementation(async (callback: (tx: typeof transaction) => Promise<boolean>) =>
    callback(transaction),
  );
  mocks.prisma.refreshToken.findUnique.mockResolvedValue({
    id: "refresh-1",
    usedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    sessionId: "session-1",
    session: { userId: "user-1", revokedAt: null, keepLoggedIn: false },
  });
  transaction.refreshToken.updateMany.mockResolvedValue({ count: 1 });
  transaction.refreshToken.create.mockResolvedValue({});
  transaction.session.update.mockResolvedValue({});
  mocks.prisma.session.update.mockResolvedValue({});
});

describe("refresh token rotation", () => {
  it("uses and accepts only HS256 access tokens", () => {
    const payload = { sub: "user-1", sid: "session-1" };
    const token = signAccessToken(payload);
    const noneAlgorithmToken = jwt.sign(payload, "", { algorithm: "none" });

    expect(verifyAccessToken(token)).toMatchObject(payload);
    expect(() => verifyAccessToken(noneAlgorithmToken)).toThrow();
  });

  it("atomically claims the old token before creating its replacement", async () => {
    const result = await rotateRefreshToken("refresh-token");

    expect(result.refreshToken).toBeTruthy();
    expect(transaction.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: "refresh-1", usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(transaction.refreshToken.create).toHaveBeenCalledOnce();
    expect(transaction.session.update).toHaveBeenCalledOnce();
  });

  it("revokes the session when another request already claimed the token", async () => {
    transaction.refreshToken.updateMany.mockResolvedValue({ count: 0 });

    await expect(rotateRefreshToken("refresh-token")).rejects.toMatchObject({
      code: "SESSION_REVOKED",
      status: 401,
    });
    expect(transaction.refreshToken.create).not.toHaveBeenCalled();
    expect(mocks.prisma.session.update).toHaveBeenCalledWith({
      where: { id: "session-1" },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it("revokes the session when a previously rotated token is reused", async () => {
    mocks.prisma.refreshToken.findUnique.mockResolvedValueOnce({
      id: "refresh-1",
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      sessionId: "session-1",
      session: { userId: "user-1", revokedAt: null, keepLoggedIn: false },
    });

    await expect(rotateRefreshToken("refresh-token")).rejects.toMatchObject({
      code: "SESSION_REVOKED",
      status: 401,
    });
    expect(mocks.prisma.session.update).toHaveBeenCalledWith({
      where: { id: "session-1" },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
