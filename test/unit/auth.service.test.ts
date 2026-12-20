import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const loginAttempt = {
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const transaction = {
    $executeRaw: vi.fn(),
    loginAttempt,
  };
  const prisma = {
    user: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    emailCode: {
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    loginAttempt,
    $transaction: vi.fn(),
  };
  return {
    prisma,
    transaction,
    verifyPassword: vi.fn(),
    verifyDummyPassword: vi.fn(),
    createSessionWithTokens: vi.fn(),
    sendVerifyEmailCode: vi.fn(),
    sendResetPasswordLink: vi.fn(),
    sendPasswordChangedNotice: vi.fn(),
    sendWelcomeEmail: vi.fn(),
    sendNewLoginAlert: vi.fn(),
  };
});

vi.mock("../../src/utils/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("../../src/services/password.service", () => ({
  hashPassword: vi.fn(async (password: string) => `hashed:${password}`),
  verifyPassword: mocks.verifyPassword,
  verifyDummyPassword: mocks.verifyDummyPassword,
}));
vi.mock("../../src/services/token.service", () => ({
  createSessionWithTokens: mocks.createSessionWithTokens,
  rotateRefreshToken: vi.fn(),
}));
vi.mock("../../src/utils/crypto", () => ({
  randomSixDigitCode: () => "123456",
  hmacSha256Hex: (value: string) => `hmac:${value}`,
  timingSafeEqualHex: (left: string, right: string) => left === right,
  randomToken: (bytes: number) => "x".repeat(bytes * 2),
  sha256Hex: (value: string) => `sha:${value}`,
}));
vi.mock("../../src/mail/outbox.worker", () => ({
  sendVerifyEmailCode: mocks.sendVerifyEmailCode,
  sendResetPasswordLink: mocks.sendResetPasswordLink,
  sendPasswordChangedNotice: mocks.sendPasswordChangedNotice,
  sendWelcomeEmail: mocks.sendWelcomeEmail,
  sendNewLoginAlert: mocks.sendNewLoginAlert,
  sendSafely: async (sendNotice: () => Promise<void>) => {
    try {
      await sendNotice();
    } catch {
      // Mirrors the non-critical notice wrapper used by auth flows.
    }
  },
}));

let signup: typeof import("../../src/services/auth.service").signup;
let verifyEmail: typeof import("../../src/services/auth.service").verifyEmail;
let login: typeof import("../../src/services/auth.service").login;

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

  const service = await import("../../src/services/auth.service");
  signup = service.signup;
  verifyEmail = service.verifyEmail;
  login = service.login;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.prisma.$transaction.mockImplementation(async (arg: unknown) =>
    Array.isArray(arg)
      ? Promise.all(arg)
      : (arg as (tx: typeof mocks.transaction) => Promise<unknown>)(mocks.transaction),
  );
  mocks.transaction.$executeRaw.mockResolvedValue(1);
  mocks.prisma.emailCode.findFirst.mockResolvedValue({
    id: "code-1",
    codeHmac: "hmac:123456",
    attempts: 0,
    expiresAt: new Date(Date.now() + 60_000),
  });
  mocks.prisma.emailCode.update.mockResolvedValue({});
  mocks.prisma.emailCode.updateMany.mockResolvedValue({ count: 1 });
  mocks.prisma.emailCode.create.mockResolvedValue({});
  mocks.prisma.user.update.mockResolvedValue({});
  mocks.prisma.user.create.mockResolvedValue({});
  mocks.prisma.loginAttempt.count.mockResolvedValue(0);
  mocks.prisma.loginAttempt.create.mockResolvedValue({});
  mocks.prisma.loginAttempt.update.mockResolvedValue({});
  mocks.sendVerifyEmailCode.mockResolvedValue(undefined);
  mocks.sendWelcomeEmail.mockResolvedValue(undefined);
  mocks.sendNewLoginAlert.mockResolvedValue(undefined);
  mocks.createSessionWithTokens.mockResolvedValue({
    accessToken: "access",
    refreshToken: "refresh",
    expiresIn: 900,
    sessionId: "session-1",
  });
});

describe("authentication service resilience", () => {
  it("completes signup, email verification, and password login", async () => {
    const user = {
      id: "user-1",
      name: "Person",
      email: "person@example.com",
      emailVerified: false,
      passwordHash: "hashed:Password123",
      plan: "free",
      createdAt: new Date(),
    };
    const verifiedUser = { ...user, emailVerified: true };
    mocks.prisma.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(verifiedUser);
    mocks.prisma.user.create.mockResolvedValue(user);
    mocks.prisma.user.update.mockResolvedValue(verifiedUser);
    mocks.prisma.user.findUniqueOrThrow.mockResolvedValue(verifiedUser);
    mocks.verifyPassword.mockResolvedValue(true);

    await expect(signup({
      name: "Person",
      email: "person@example.com",
      password: "Password123",
    })).resolves.toMatchObject({ email: "person@example.com" });

    const verified = await verifyEmail({ email: "person@example.com", code: "123456" });
    const loggedIn = await login({
      email: "person@example.com",
      password: "Password123",
      keepLoggedIn: false,
    });

    expect(verified.accessToken).toBe("access");
    expect(loggedIn.accessToken).toBe("access");
    expect(mocks.createSessionWithTokens).toHaveBeenCalledTimes(2);
  });

  it("restarts verification for an existing unverified signup", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      emailVerified: false,
    });
    mocks.prisma.user.update.mockResolvedValue({ id: "user-1", email: "person@example.com" });

    await expect(signup({
      name: "Person",
      email: "person@example.com",
      password: "NewPassword123!",
    })).resolves.toMatchObject({ email: "person@example.com" });

    expect(mocks.prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { name: "Person", passwordHash: "hashed:NewPassword123!" },
    });
    expect(mocks.sendVerifyEmailCode).toHaveBeenCalledOnce();
  });

  it("returns tokens when the welcome and login notice emails fail", async () => {
    const user = {
      id: "user-1",
      name: "Person",
      email: "person@example.com",
      emailVerified: false,
      plan: "free",
      createdAt: new Date(),
    };
    mocks.prisma.user.findUnique.mockResolvedValue(user);
    mocks.prisma.user.update.mockResolvedValue({ ...user, emailVerified: true });
    mocks.prisma.user.findUniqueOrThrow.mockResolvedValue({ ...user, emailVerified: true });
    mocks.sendWelcomeEmail.mockRejectedValue(new Error("SMTP unavailable"));
    mocks.sendNewLoginAlert.mockRejectedValue(new Error("SMTP unavailable"));

    const result = await verifyEmail({ email: user.email, code: "123456", deviceName: "test" });

    expect(result.accessToken).toBe("access");
    expect(result.user.emailVerified).toBe(true);
  });

  it("expires the code and sends a replacement on the fifth wrong attempt", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      emailVerified: false,
    });
    mocks.prisma.emailCode.findFirst.mockResolvedValue({
      id: "code-1",
      codeHmac: "hmac:different",
      attempts: 4,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(verifyEmail({ email: "person@example.com", code: "123456" })).rejects.toMatchObject({
      code: "CODE_EXPIRED",
      status: 410,
    });
    expect(mocks.prisma.emailCode.updateMany).toHaveBeenCalledOnce();
    expect(mocks.sendVerifyEmailCode).toHaveBeenCalledOnce();
  });

  it("sends a replacement when the verification code is already expired", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      emailVerified: false,
    });
    mocks.prisma.emailCode.findFirst.mockResolvedValue({
      id: "code-1",
      codeHmac: "hmac:123456",
      attempts: 0,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(verifyEmail({ email: "person@example.com", code: "123456" })).rejects.toMatchObject({
      code: "CODE_EXPIRED",
      status: 410,
    });
    expect(mocks.sendVerifyEmailCode).toHaveBeenCalledOnce();
  });

  it("blocks login after ten failed attempts for the email", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      emailVerified: true,
      passwordHash: "hash",
    });
    mocks.prisma.loginAttempt.count.mockResolvedValue(10);

    await expect(login({
      email: "person@example.com",
      password: "wrongpass1",
      keepLoggedIn: false,
    })).rejects.toMatchObject({ code: "TOO_MANY_ATTEMPTS", status: 429 });

    expect(mocks.prisma.loginAttempt.create).not.toHaveBeenCalled();
  });

  it("records a failed password attempt for per-email lockout", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      emailVerified: true,
      passwordHash: "hash",
    });
    mocks.verifyPassword.mockResolvedValue(false);

    await expect(login({
      email: "person@example.com",
      password: "wrongpass1",
      keepLoggedIn: false,
      ip: "192.0.2.1",
    })).rejects.toMatchObject({ code: "INVALID_CREDENTIALS", status: 401 });

    expect(mocks.prisma.loginAttempt.create).toHaveBeenCalledWith({
      data: { email: "person@example.com", ip: "192.0.2.1", kind: "login", success: false },
    });
    expect(mocks.transaction.$executeRaw).toHaveBeenCalledOnce();
  });
});
