import crypto from "node:crypto";
import { env } from "../config/env";
import { ApiError } from "../utils/errors";

export interface GitHubProfile {
  id: string;
  email: string;
  name: string;
}

function getOAuthStateSecret(): string {
  if (env.OAUTH_STATE_SECRET) return env.OAUTH_STATE_SECRET;
  return crypto.createHmac("sha256", env.CODE_PEPPER).update("testpilot/github-oauth-state/v1").digest("hex");
}

function invalidGitHubResponse(): ApiError {
  return new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// PUBLIC_API_URL must be set to this backend's real public URL in every deployed
// environment (e.g. https://test-pilot-backend.vercel.app) — it defaults to
// http://localhost:4000, and if that leaks into a production redirect_uri, GitHub
// sign-in silently redirects to localhost and fails. It must also exactly match
// the "Authorization callback URL" configured on the GitHub OAuth App.
export function githubAuthorizeUrl(state: string): string {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    throw new ApiError(503, "GITHUB_OAUTH_UNAVAILABLE", "GitHub sign-in is not configured.");
  }
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${env.PUBLIC_API_URL}/v1/auth/github/callback`,
    scope: "read:user user:email",
    state,
    allow_signup: "true",
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export function signGithubState(clientState: string): string {
  const ts = Date.now().toString();
  const sig = crypto.createHmac("sha256", getOAuthStateSecret()).update(`${clientState}.${ts}`).digest("hex");
  return `${clientState}.${ts}.${sig}`;
}

export function verifyGithubState(signedState: string, maxAgeMs = 10 * 60 * 1000): string {
  const parts = signedState.split(".");
  if (parts.length !== 3) throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");

  const [clientState, ts, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", getOAuthStateSecret()).update(`${clientState}.${ts}`).digest("hex");
  const timestamp = Number(ts);

  const sigBuf = Buffer.from(sig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  if (!Number.isSafeInteger(timestamp) || timestamp > Date.now() || Date.now() - timestamp > maxAgeMs) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  return clientState;
}

export async function exchangeGithubCode(code: string): Promise<GitHubProfile> {
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${env.PUBLIC_API_URL}/v1/auth/github/callback`,
    }),
    signal: AbortSignal.timeout(5_000),
  });

  if (!tokenRes.ok) throw invalidGitHubResponse();
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw invalidGitHubResponse();
  }

  const authHeader = { Authorization: `Bearer ${tokenJson.access_token}`, "User-Agent": "TestPilot-Backend" };

  const userRes = await fetch("https://api.github.com/user", {
    headers: authHeader,
    signal: AbortSignal.timeout(5_000),
  });
  if (!userRes.ok) throw invalidGitHubResponse();
  const user = (await userRes.json()) as unknown;
  if (
    !isRecord(user) ||
    typeof user.id !== "number" ||
    typeof user.login !== "string" ||
    (user.name !== null && user.name !== undefined && typeof user.name !== "string")
  ) {
    throw invalidGitHubResponse();
  }
  const login = user.login;
  const id = user.id;
  const name = typeof user.name === "string" ? user.name : login;

  const emailsRes = await fetch("https://api.github.com/user/emails", {
    headers: authHeader,
    signal: AbortSignal.timeout(5_000),
  });
  if (!emailsRes.ok) throw invalidGitHubResponse();
  const emails = (await emailsRes.json()) as unknown;
  if (!Array.isArray(emails)) throw invalidGitHubResponse();

  const primaryVerified = emails.find(
    (entry): entry is { email: string; primary: boolean; verified: boolean } =>
      isRecord(entry) &&
      typeof entry.email === "string" &&
      entry.primary === true &&
      entry.verified === true,
  );
  if (!primaryVerified) {
    throw invalidGitHubResponse();
  }

  return {
    id: String(id),
    email: primaryVerified.email,
    name,
  };
}
