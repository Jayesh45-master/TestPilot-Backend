import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    loginAttempt: { update: vi.fn() },
    $transaction: vi.fn(),
  },
  tx: {
    $executeRaw: vi.fn(),
    loginAttempt: {
      count: vi.fn(),
      create: vi.fn(),
    },
  },
  sendMail: vi.fn(),
}));

vi.mock("../../src/utils/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("../../src/mail/transport", () => ({ transport: { sendMail: mocks.sendMail } }));
vi.mock("nodemailer", () => ({ default: { getTestMessageUrl: vi.fn(() => false) } }));

let sendVerifyEmailCode: typeof import("../../src/mail/outbox.worker").sendVerifyEmailCode;
let sendWelcomeEmail: typeof import("../../src/mail/outbox.worker").sendWelcomeEmail;
let sendSafely: typeof import("../../src/mail/outbox.worker").sendSafely;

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
  process.env.EMAIL_DAILY_CAP = "1";

  const worker = await import("../../src/mail/outbox.worker");
  sendVerifyEmailCode = worker.sendVerifyEmailCode;
  sendWelcomeEmail = worker.sendWelcomeEmail;
  sendSafely = worker.sendSafely;
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.prisma.$transaction.mockImplementation(async (callback: (tx: typeof mocks.tx) => Promise<unknown>) =>
    callback(mocks.tx),
  );
  mocks.tx.$executeRaw.mockResolvedValue(1);
  mocks.tx.loginAttempt.count.mockResolvedValue(0);
  mocks.tx.loginAttempt.create.mockResolvedValue({ id: 1n });
  mocks.prisma.loginAttempt.update.mockResolvedValue({});
  mocks.sendMail.mockResolvedValue({ messageId: "test-message" });
});

describe("email outbox", () => {
  it("reserves a daily email slot and records successful delivery", async () => {
    await sendVerifyEmailCode("person@example.com", "123456");

    expect(mocks.tx.$executeRaw).toHaveBeenCalledOnce();
    expect(mocks.tx.loginAttempt.create).toHaveBeenCalledWith({
      data: { email: "person@example.com", kind: "email_sent", success: false },
    });
    expect(mocks.sendMail).toHaveBeenCalledOnce();
    expect(mocks.prisma.loginAttempt.update).toHaveBeenCalledWith({
      where: { id: 1n },
      data: { success: true },
    });
  });

  it("rejects required email when the daily cap is reached", async () => {
    mocks.tx.loginAttempt.count.mockResolvedValue(1);

    await expect(sendVerifyEmailCode("person@example.com", "123456")).rejects.toMatchObject({
      code: "EMAIL_TEMPORARILY_UNAVAILABLE",
      status: 503,
    });
    expect(mocks.sendMail).not.toHaveBeenCalled();
  });

  it("does not fail the caller when a non-critical notice cannot be delivered", async () => {
    mocks.sendMail.mockRejectedValue(new Error("SMTP unavailable"));

    await expect(sendSafely(() => sendWelcomeEmail("person@example.com", "Person"))).resolves.toBeUndefined();
  });
});
