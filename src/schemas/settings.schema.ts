import { z } from "zod";

const neverTapWord = z.string().max(40);

export const settingsDocSchema = z
  .object({
    schema: z.literal(1),
    testDefaults: z
      .object({
        depth: z.enum(["quick", "standard", "deep"]),
        trickyInputs: z.boolean(),
        rotationTest: z.boolean(),
        neverTap: z.array(neverTapWord).max(50),
      })
      .strict(),
    ai: z.object({ visionChecks: z.boolean() }).strict(),
    privacy: z.object({ deleteTestsOlderThanDays: z.number().int().min(1).max(365) }).strict(),
    ui: z.object({ dismissedTips: z.array(z.string().max(60)).max(50) }).strict(),
  })
  .strict();

export const putSettingsSchema = z
  .object({
    baseVersion: z.number().int().min(0),
    settings: settingsDocSchema,
  })
  .refine((v) => Buffer.byteLength(JSON.stringify(v.settings), "utf8") <= 8192, {
    message: "Settings document is too large (max 8 KB).",
    path: ["settings"],
  });

export const DEFAULT_SETTINGS = {
  schema: 1,
  testDefaults: {
    depth: "quick",
    trickyInputs: true,
    rotationTest: false,
    neverTap: ["Pay", "Buy", "Delete account", "Send", "Call", "Logout"],
  },
  ai: { visionChecks: false },
  privacy: { deleteTestsOlderThanDays: 30 },
  ui: { dismissedTips: [] as string[] },
};
