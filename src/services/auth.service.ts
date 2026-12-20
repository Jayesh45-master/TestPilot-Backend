import { prisma } from "../utils/prisma";
import { hashPassword, verifyPassword, verifyDummyPassword } from "./password.service";
import { createSessionWithTokens, rotateRefreshToken } from "./token.service";
import { randomSixDigitCode, hmacSha256Hex, timingSafeEqualHex, randomToken, sha256Hex } from "../utils/crypto";
import {
  sendVerifyEmailCode,
  sendResetPasswordLink,
  sendPasswordChangedNotice,
  sendWelcomeEmail,
  sendNewLoginAlert,
  sendSafely,
} from "../mail/outbox.worker";
import { Errors, ApiError } from "../utils/errors";
import { env } from "../config/env";
import { verifyGoogleIdToken } from "../providers/google";
import { githubAuthorizeUrl, signGithubState, verifyGithubState, exchangeGithubCode as exchangeGithubCodeWithGitHub } from "../providers/github";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_SEC = 60;
const MAX_CODE_ATTEMPTS = 5;
const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 10;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const HANDOFF_TTL_MS = 60 * 1000;

async function reserveLoginAttempt(email: string, ip: string | undefined) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 0))`;
    const failures = await tx.loginAttempt.count({
      where: {
        email,
        kind: "login",
        success: false,
        createdAt: { gte: new Date(Date.now() - LOGIN_FAILURE_WINDOW_MS) },
      },
    });
    if (failures >= MAX_LOGIN_FAILURES) {
      throw Errors.tooManyAttempts(LOGIN_FAILURE_WINDOW_MS / 1000);
    }

    return tx.loginAttempt.create({
      data: { email, ip, kind: "login", success: false },
    });
  });
}

function toPublicUser(user: { id: string; name: string; email: string; emailVerified: boolean; plan: string; createdAt: Date }) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    plan: user.plan,
    identities: ["password"],
    createdAt: user.createdAt,
  };
}

async function issueAndSendCode(userId: string, email: string) {
  await prisma.emailCode.updateMany({
    where: { userId, purpose: "verify_email", consumedAt: null },
    data: { consumedAt: new Date() },
  });

  const code = randomSixDigitCode();
  await prisma.emailCode.create({
    data: {
      userId,
      purpose: "verify_email",
      codeHmac: hmacSha256Hex(code, env.CODE_PEPPER),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });

  await sendVerifyEmailCode(email, code);
}

async function notifyNewLogin(email: string, deviceName: string | undefined) {
  await sendSafely(() =>
    sendNewLoginAlert(email, {
      deviceName: deviceName ?? "Unknown device",
      when: new Date(),
    }),
  );
}

export async function signup(input: { name: string; email: string; password: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    if (existing.emailVerified) {
      throw Errors.emailTaken();
    }

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        passwordHash,
      },
    });

    await issueAndSendCode(user.id, user.email);
    return { email: user.email, resendAvailableInSec: RESEND_COOLDOWN_SEC };
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      termsAcceptedAt: new Date(),
    },
  });

  await issueAndSendCode(user.id, user.email);

  return { email: user.email, resendAvailableInSec: RESEND_COOLDOWN_SEC };
}

export async function verifyEmail(input: { email: string; code: string; deviceName?: string; ip?: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) throw Errors.codeInvalid();

  const activeCode = await prisma.emailCode.findFirst({
    where: { userId: user.id, purpose: "verify_email", consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!activeCode) throw Errors.codeExpired();

  if (activeCode.expiresAt < new Date()) {
    await issueAndSendCode(user.id, user.email);
    throw Errors.codeExpired();
  }

  if (activeCode.attempts >= MAX_CODE_ATTEMPTS) {
    throw Errors.codeExpired();
  }

  const submittedHmac = hmacSha256Hex(input.code, env.CODE_PEPPER);
  const matches = timingSafeEqualHex(submittedHmac, activeCode.codeHmac);

  if (!matches) {
    const attempts = activeCode.attempts + 1;
    await prisma.emailCode.update({
      where: { id: activeCode.id },
      data: { attempts: { increment: 1 } },
    });
    if (attempts >= MAX_CODE_ATTEMPTS) {
      await issueAndSendCode(user.id, user.email);
      throw Errors.codeExpired();
    }
    throw Errors.codeInvalid();
  }

  await prisma.$transaction([
    prisma.emailCode.update({ where: { id: activeCode.id }, data: { consumedAt: new Date() } }),
    prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } }),
  ]);

  const tokens = await createSessionWithTokens(user.id, input.deviceName, false);
  const updatedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

  await sendSafely(() => sendWelcomeEmail(updatedUser.email, updatedUser.name));
  await notifyNewLogin(updatedUser.email, input.deviceName);

  return { ...tokens, user: toPublicUser(updatedUser) };
}

export async function resendCode(input: { email: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (user && !user.emailVerified) {
    await issueAndSendCode(user.id, user.email);
  }
  // Same reply whether or not the email exists.
  return { resendAvailableInSec: RESEND_COOLDOWN_SEC };
}

export async function login(input: { email: string; password: string; keepLoggedIn: boolean; deviceName?: string; ip?: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (!user || !user.passwordHash) {
    await verifyDummyPassword();
    throw Errors.invalidCredentials();
  }

  const loginAttempt = await reserveLoginAttempt(input.email, input.ip);
  const valid = await verifyPassword(user.passwordHash, input.password);
  if (!valid) {
    throw Errors.invalidCredentials();
  }

  await prisma.loginAttempt.update({
    where: { id: loginAttempt.id },
    data: { success: true },
  });

  if (!user.emailVerified) {
    await issueAndSendCode(user.id, user.email);
    throw Errors.emailNotVerified();
  }

  const tokens = await createSessionWithTokens(user.id, input.deviceName, input.keepLoggedIn);
  await notifyNewLogin(user.email, input.deviceName);
  return { ...tokens, user: toPublicUser(user) };
}

export async function refresh(input: { refreshToken: string }) {
  return rotateRefreshToken(input.refreshToken);
}

export async function forgotPassword(input: { email: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (user && user.passwordHash) {
    const token = randomToken(32);
    await prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: sha256Hex(token),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    const link = `${env.PUBLIC_API_URL}/v1/r/reset?token=${token}`;
    await sendResetPasswordLink(user.email, link);
  }

  // Always the same reply, whether or not the account exists.
}

export async function resetPassword(input: { token: string; newPassword: string }) {
  const tokenHash = sha256Hex(input.token);
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } });

  if (!reset || reset.usedAt) {
    throw Errors.resetTokenInvalid();
  }

  if (reset.expiresAt < new Date()) {
    throw Errors.resetTokenExpired();
  }

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.$transaction([
    prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
    prisma.session.updateMany({ where: { userId: reset.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);

  const user = await prisma.user.findUniqueOrThrow({ where: { id: reset.userId } });
  await sendSafely(() => sendPasswordChangedNotice(user.email));
}

export async function logout(input: { refreshToken: string }) {
  const tokenHash = sha256Hex(input.refreshToken);
  const refreshToken = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (refreshToken) {
    await prisma.session.update({
      where: { id: refreshToken.sessionId },
      data: { revokedAt: new Date() },
    });
  }
  // Idempotent: unknown/already-revoked tokens still return success.
}

export async function logoutAll(userId: string) {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

async function identitiesForUser(userId: string, user: { passwordHash: string | null }): Promise<string[]> {
  const linked = await prisma.authIdentity.findMany({ where: { userId } });
  const list = linked.map((i) => i.provider);
  if (user.passwordHash) list.unshift("password");
  return list;
}

export async function signInWithGoogle(input: { idToken: string; deviceName?: string }) {
  const profile = await verifyGoogleIdToken(input.idToken);

  let identity = await prisma.authIdentity.findUnique({
    where: { provider_providerUserId: { provider: "google", providerUserId: profile.sub } },
  });

  let userId: string;
  let isNewUser = false;

  if (identity) {
    userId = identity.userId;
  } else {
    const existingByEmail = await prisma.user.findUnique({ where: { email: profile.email } });

    if (existingByEmail) {
      userId = existingByEmail.id;
      if (!existingByEmail.emailVerified) {
        // Delete the unverified password signup to prevent pre-hijacking, then verify.
        await prisma.user.update({ where: { id: userId }, data: { emailVerified: true, passwordHash: null } });
      }
    } else {
      const created = await prisma.user.create({
        data: { name: profile.name, email: profile.email, emailVerified: true },
      });
      userId = created.id;
      isNewUser = true;
    }

    identity = await prisma.authIdentity.create({
      data: { userId, provider: "google", providerUserId: profile.sub, providerEmail: profile.email },
    });
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const tokens = await createSessionWithTokens(userId, input.deviceName, false);
  const identities = await identitiesForUser(userId, user);

  if (isNewUser) {
    await sendSafely(() => sendWelcomeEmail(user.email, user.name));
  }
  await notifyNewLogin(user.email, input.deviceName);

  return { ...tokens, user: { ...toPublicUser(user), identities } };
}

export function githubStart(clientState: string): string {
  const signedState = signGithubState(clientState);
  return githubAuthorizeUrl(signedState);
}

export async function githubCallback(code: string, signedState: string): Promise<string> {
  const clientState = verifyGithubState(signedState);
  const profile = await exchangeGithubCodeWithGitHub(code);

  let identity = await prisma.authIdentity.findUnique({
    where: { provider_providerUserId: { provider: "github", providerUserId: profile.id } },
  });

  let userId: string;

  if (identity) {
    userId = identity.userId;
  } else {
    const existingByEmail = await prisma.user.findUnique({ where: { email: profile.email } });

    if (existingByEmail) {
      userId = existingByEmail.id;
      if (!existingByEmail.emailVerified) {
        await prisma.user.update({ where: { id: userId }, data: { emailVerified: true, passwordHash: null } });
      }
    } else {
      const created = await prisma.user.create({
        data: { name: profile.name, email: profile.email, emailVerified: true },
      });
      userId = created.id;
    }

    identity = await prisma.authIdentity.create({
      data: { userId, provider: "github", providerUserId: profile.id, providerEmail: profile.email },
    });
  }

  const handoffCode = randomToken(24);
  await prisma.oauthHandoff.create({
    data: {
      codeHash: sha256Hex(handoffCode),
      userId,
      stateHash: sha256Hex(clientState),
      expiresAt: new Date(Date.now() + HANDOFF_TTL_MS),
    },
  });

  return `${env.APP_SCHEME}://auth/github?code=${handoffCode}`;
}

export async function githubExchange(input: { code: string; state: string; deviceName?: string }) {
  const codeHash = sha256Hex(input.code);
  const handoff = await prisma.oauthHandoff.findUnique({ where: { codeHash } });

  if (!handoff || handoff.usedAt || handoff.expiresAt < new Date()) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  const stateHash = sha256Hex(input.state);
  if (stateHash !== handoff.stateHash) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  await prisma.oauthHandoff.update({ where: { id: handoff.id }, data: { usedAt: new Date() } });

  const user = await prisma.user.findUniqueOrThrow({ where: { id: handoff.userId } });
  const tokens = await createSessionWithTokens(user.id, input.deviceName, false);
  const identities = await identitiesForUser(user.id, user);

  // The handoff lives only 60s, so a user created within the last 2 minutes
  // was almost certainly created by this very sign-in a moment ago.
  const isNewUser = Date.now() - user.createdAt.getTime() < 2 * 60 * 1000;
  if (isNewUser) {
    await sendSafely(() => sendWelcomeEmail(user.email, user.name));
  }
  await notifyNewLogin(user.email, input.deviceName);

  return { ...tokens, user: { ...toPublicUser(user), identities } };
}
