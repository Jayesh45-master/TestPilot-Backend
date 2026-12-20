import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../utils/prisma";
import { randomToken, sha256Hex } from "../utils/crypto";
import { Errors } from "../utils/errors";

export interface AccessTokenPayload {
  sub: string;
  sid: string;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { algorithm: "HS256", expiresIn: env.ACCESS_TOKEN_TTL_SEC });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] }) as AccessTokenPayload;
}

export async function createSessionWithTokens(userId: string, deviceName: string | undefined, keepLoggedIn: boolean) {
  const session = await prisma.session.create({
    data: { userId, deviceName, keepLoggedIn },
  });

  const refreshToken = randomToken(32);
  const ttlMs = keepLoggedIn ? env.REFRESH_TTL_DAYS_KEEP * 24 * 60 * 60 * 1000 : env.REFRESH_TTL_HOURS_SESSION * 60 * 60 * 1000;

  await prisma.refreshToken.create({
    data: {
      sessionId: session.id,
      tokenHash: sha256Hex(refreshToken),
      expiresAt: new Date(Date.now() + ttlMs),
    },
  });

  const accessToken = signAccessToken({ sub: userId, sid: session.id });

  return { accessToken, refreshToken, expiresIn: env.ACCESS_TOKEN_TTL_SEC, sessionId: session.id };
}

export async function rotateRefreshToken(presentedToken: string) {
  const tokenHash = sha256Hex(presentedToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { session: true },
  });

  if (!existing || existing.session.revokedAt) {
    throw Errors.sessionRevoked();
  }

  if (existing.usedAt) {
    // Reuse of an already-rotated token: treat as a stolen token, kill the whole session.
    await prisma.session.update({ where: { id: existing.sessionId }, data: { revokedAt: new Date() } });
    throw Errors.sessionRevoked();
  }

  if (existing.expiresAt < new Date()) {
    throw Errors.sessionRevoked();
  }

  const newRefreshToken = randomToken(32);
  const ttlMs = existing.session.keepLoggedIn
    ? env.REFRESH_TTL_DAYS_KEEP * 24 * 60 * 60 * 1000
    : env.REFRESH_TTL_HOURS_SESSION * 60 * 60 * 1000;

  const claimed = await prisma.$transaction(async (tx) => {
    const claim = await tx.refreshToken.updateMany({
      where: { id: existing.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claim.count === 0) return false;

    await tx.refreshToken.create({
      data: {
        sessionId: existing.sessionId,
        tokenHash: sha256Hex(newRefreshToken),
        expiresAt: new Date(Date.now() + ttlMs),
      },
    });
    await tx.session.update({ where: { id: existing.sessionId }, data: { lastSeenAt: new Date() } });
    return true;
  });

  if (!claimed) {
    await prisma.session.update({ where: { id: existing.sessionId }, data: { revokedAt: new Date() } });
    throw Errors.sessionRevoked();
  }

  const accessToken = signAccessToken({ sub: existing.session.userId, sid: existing.sessionId });

  return { accessToken, refreshToken: newRefreshToken, expiresIn: env.ACCESS_TOKEN_TTL_SEC };
}
