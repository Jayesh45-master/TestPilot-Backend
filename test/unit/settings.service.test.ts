import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, settingsDocSchema } from "../../src/schemas/settings.schema";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock("../../src/utils/prisma", () => ({
  prisma: { userSettings: mocks },
}));

let putSettings: typeof import("../../src/services/settings.service").putSettings;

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

  ({ putSettings } = await import("../../src/services/settings.service"));
});

beforeEach(() => vi.clearAllMocks());

describe("settings validation and versioning", () => {
  it("rejects unknown settings keys", () => {
    const invalid = {
      ...DEFAULT_SETTINGS,
      unexpected: true,
    };

    expect(settingsDocSchema.safeParse(invalid).success).toBe(false);
  });

  it("returns the current server copy when the settings version is stale", async () => {
    const serverSettings = { version: 3, settings: DEFAULT_SETTINGS };
    mocks.findUnique.mockResolvedValue({ userId: "user-1", ...serverSettings });

    await expect(putSettings("user-1", 2, DEFAULT_SETTINGS)).rejects.toMatchObject({
      code: "SETTINGS_CONFLICT",
      status: 409,
      extraData: serverSettings,
    });

    expect(mocks.update).not.toHaveBeenCalled();
  });
});
