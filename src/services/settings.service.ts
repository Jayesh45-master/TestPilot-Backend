import { prisma } from "../utils/prisma";
import { DEFAULT_SETTINGS } from "../schemas/settings.schema";
import { ApiError } from "../utils/errors";

export async function getSettings(userId: string) {
  const row = await prisma.userSettings.findUnique({ where: { userId } });
  if (!row) {
    return { version: 1, settings: DEFAULT_SETTINGS };
  }
  return { version: row.version, settings: row.settings };
}

export async function putSettings(userId: string, baseVersion: number, settings: unknown) {
  const existing = await prisma.userSettings.findUnique({ where: { userId } });

  if (!existing) {
    const created = await prisma.userSettings.create({
      data: { userId, version: 1, settings: settings as object },
    });
    return { version: created.version, settings: created.settings };
  }

  if (existing.version !== baseVersion) {
    throw new ApiError(409, "SETTINGS_CONFLICT", "Another phone changed settings.", {
      extraData: { version: existing.version, settings: existing.settings },
    });
  }

  const updated = await prisma.userSettings.update({
    where: { userId },
    data: { version: existing.version + 1, settings: settings as object },
  });

  return { version: updated.version, settings: updated.settings };
}
