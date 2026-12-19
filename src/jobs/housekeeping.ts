import { prisma } from "../utils/prisma";

export async function runHousekeeping(): Promise<{ deleted: Record<string, number> }> {
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [emailCodes, passwordResets, refreshTokens, oauthHandoffs, loginAttempts] = await Promise.all([
    prisma.emailCode.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.passwordReset.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.oauthHandoff.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: dayAgo } } }),
  ]);

  return {
    deleted: {
      emailCodes: emailCodes.count,
      passwordResets: passwordResets.count,
      refreshTokens: refreshTokens.count,
      oauthHandoffs: oauthHandoffs.count,
      loginAttempts: loginAttempts.count,
    },
  };
}
