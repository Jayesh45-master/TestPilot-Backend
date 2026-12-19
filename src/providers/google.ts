import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env";
import { ApiError } from "../utils/errors";

const client = new OAuth2Client(env.GOOGLE_WEB_CLIENT_ID);

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  if (!env.GOOGLE_WEB_CLIENT_ID) {
    throw new ApiError(500, "INTERNAL", "Google sign-in is not configured on this server.");
  }

  let ticket;
  try {
    ticket = await client.verifyIdToken({ idToken, audience: env.GOOGLE_WEB_CLIENT_ID });
  } catch {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email || !payload.email_verified) {
    throw new ApiError(401, "SOCIAL_TOKEN_INVALID", "Sign-in failed. Try again.");
  }

  return {
    sub: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified,
    name: payload.name ?? payload.email.split("@")[0],
  };
}
