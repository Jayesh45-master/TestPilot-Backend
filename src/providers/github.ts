import crypto from "node:crypto";
import { env } from "../config/env";
import { ApiError } from "../utils/errors";

export interface GitHubProfile {
  id: string;
  email: string;
  name: string;
}

// PUBLIC_API_URL must be set to this backend's real public URL in every deployed
// environment (e.g. https://test-pilot-backend.vercel.app) — it defaults to
// http://localhost:4000, and if that leaks into a production redirect_uri, GitHub
// sign-in silently redirects to localhost and fails. It must also exactly match
// the "Authorization callback URL" configured on the GitHub OAuth App.
export function githubAuthorizeUrl(state: string): string {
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
  const sig = crypto.createHmac("sha256", env.CODE_PEPPER).update(`${clientState}.${ts}`).digest("hex");
  return `${clientState}.${ts}.${sig}`;
}

export function verifyGithubState(signedState: string, maxAgeMs = 10 * 60 * 1000): string {
  const parts = signedState.split(".");
  if (parts.length !== 3) throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");

  const [clientState, ts, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", env.CODE_PEPPER).update(`${clientState}.${ts}`).digest("hex");

  const sigBuf = Buffer.from(sig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  if (Date.now() - Number(ts) > maxAgeMs) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  return clientState;
}

export async function exchangeGithubCode(code: string): Promise<GitHubProfile> {
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${env.PUBLIC_API_URL}/v1/auth/github/callback`,
    }),
  });

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  const authHeader = { Authorization: `Bearer ${tokenJson.access_token}`, "User-Agent": "TestPilot-Backend" };

  const userRes = await fetch("https://api.github.com/user", { headers: authHeader });
  const user = (await userRes.json()) as { id: number; name?: string; login: string };

  const emailsRes = await fetch("https://api.github.com/user/emails", { headers: authHeader });
  const emails = (await emailsRes.json()) as { email: string; primary: boolean; verified: boolean }[];

  const primaryVerified = emails.find((e) => e.primary && e.verified);
  if (!primaryVerified) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  return {
    id: String(user.id),
    email: primaryVerified.email,
    name: user.name ?? user.login,
  };
}
