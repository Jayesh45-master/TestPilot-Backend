import { prisma } from "../utils/prisma";
import { Errors, ApiError } from "../utils/errors";
import { hashPassword, verifyPassword } from "./password.service";
import { sendPasswordChangedNotice, sendAccountDeletedNotice, sendSafely } from "../mail/outbox.worker";

function toPublicUser(user: { id: string; name: string; email: string; emailVerified: boolean; plan: string; createdAt: Date }, identities: string[]) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    plan: user.plan,
    identities,
    createdAt: user.createdAt,
  };
}

async function identitiesFor(userId: string): Promise<string[]> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const linked = await prisma.authIdentity.findMany({ where: { userId } });
  const list = linked.map((i) => i.provider);
  if (user?.passwordHash) list.unshift("password");
  return list;
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw Errors.sessionRevoked();
  return toPublicUser(user, await identitiesFor(userId));
}

export async function updateName(userId: string, name: string) {
  const user = await prisma.user.update({ where: { id: userId }, data: { name } });
  return toPublicUser(user, await identitiesFor(userId));
}

export async function changePassword(userId: string, currentSessionId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.passwordHash) {
    throw Errors.invalidCredentials();
  }

  const valid = await verifyPassword(user.passwordHash, currentPassword);
  if (!valid) {
    throw Errors.invalidCredentials();
  }

  const newHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: newHash } }),
    prisma.session.updateMany({
      where: { userId, revokedAt: null, NOT: { id: currentSessionId } },
      data: { revokedAt: new Date() },
    }),
  ]);

  await sendSafely(() => sendPasswordChangedNotice(user.email));
}

export async function listIdentities(userId: string) {
  const linked = await prisma.authIdentity.findMany({ where: { userId } });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  const result: { provider: string; linkedAt: Date; email: string }[] = [];
  if (user.passwordHash) {
    result.push({ provider: "password", linkedAt: user.createdAt, email: user.email });
  }
  for (const i of linked) {
    result.push({ provider: i.provider, linkedAt: i.createdAt, email: i.providerEmail ?? user.email });
  }
  return result;
}

export async function listSessions(userId: string, currentSessionId: string) {
  const sessions = await prisma.session.findMany({
    where: { userId, revokedAt: null },
    orderBy: { lastSeenAt: "desc" },
  });

  return sessions.map((s) => ({
    id: s.id,
    deviceName: s.deviceName,
    lastSeenAt: s.lastSeenAt,
    current: s.id === currentSessionId,
  }));
}

export async function revokeSession(userId: string, sessionId: string) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session || session.userId !== userId) {
    throw new ApiError(404, "NOT_FOUND", "Session not found.");
  }
  await prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
}

export async function deleteAccount(userId: string, currentSessionId: string, confirm: string, password?: string) {
  if (confirm !== "DELETE") {
    throw Errors.validation({ confirm: "Type DELETE to confirm." });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw Errors.sessionRevoked();

  if (user.passwordHash) {
    if (!password) {
      throw Errors.validation({ password: "Enter your password to confirm." });
    }
    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) throw Errors.invalidCredentials();
  } else {
    const session = await prisma.session.findUnique({ where: { id: currentSessionId } });
    const recentCutoff = new Date(Date.now() - 5 * 60 * 1000);
    if (!session || session.createdAt < recentCutoff) {
      throw new ApiError(401, "REAUTH_REQUIRED", "Please sign in again to delete your account.");
    }
  }

  await prisma.user.delete({ where: { id: userId } });
  await sendSafely(() => sendAccountDeletedNotice(user.email));
}
