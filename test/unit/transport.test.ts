import { beforeAll, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createTransport: vi.fn((options: unknown) => ({ options, verify: vi.fn() })),
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: mocks.createTransport,
  },
}));

beforeAll(() => {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  process.env.JWT_ACCESS_SECRET = "test-jwt-secret-long-enough";
  process.env.CODE_PEPPER = "test-code-pepper-long-enough";
  process.env.SMTP_HOST = "smtp.example.com";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_USER = "test";
  process.env.SMTP_PASS = "test";
  process.env.MAIL_FROM = "TestPilot <test@example.com>";
});

describe("SMTP transport", () => {
  it("uses unpooled connections and bounded timeouts", async () => {
    await import("../../src/mail/transport");

    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
    }));
  });
});
