import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = {
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  emailCode: {
    updateMany: vi.fn(),
    create: vi.fn(),
  },
};

vi.mock("../../src/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("../../src/services/password.service", () => ({
  hashPassword: vi.fn(async (password: string) => `hashed:${password}`),
  verifyPassword: vi.fn(),
  verifyDummyPassword: vi.fn(),
}));
vi.mock("../../src/mail/outbox.worker", () => ({
  sendVerifyEmailCode: vi.fn(),
  sendResetPasswordLink: vi.fn(),
  sendPasswordChangedNotice: vi.fn(),
  sendWelcomeEmail: vi.fn(),
  sendNewLoginAlert: vi.fn(),
}));

let signup: typeof import("../../src/services/auth.service").signup;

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

  ({ signup } = await import("../../src/services/auth.service"));
});

describe("signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates and resends verification for an existing unverified account", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      emailVerified: false,
    });
    prismaMock.user.update.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      name: "Person",
    });

    const result = await signup({
      name: "Person",
      email: "person@example.com",
      password: "NewPassword123!",
    });

    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: {
        name: "Person",
        passwordHash: "hashed:NewPassword123!",
      },
    });
    expect(prismaMock.emailCode.updateMany).toHaveBeenCalled();
    expect(prismaMock.emailCode.create).toHaveBeenCalled();
    expect(result.email).toBe("person@example.com");
  });
});
