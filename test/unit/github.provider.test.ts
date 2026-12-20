import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

let exchangeGithubCode: typeof import("../../src/providers/github").exchangeGithubCode;
let signGithubState: typeof import("../../src/providers/github").signGithubState;
let verifyGithubState: typeof import("../../src/providers/github").verifyGithubState;
const fetchMock = vi.fn();

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  process.env.JWT_ACCESS_SECRET = "test-jwt-secret-long-enough";
  process.env.CODE_PEPPER = "test-code-pepper-long-enough";
  process.env.OAUTH_STATE_SECRET = "test-oauth-state-secret-long-enough";
  process.env.SMTP_HOST = "localhost";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_USER = "test";
  process.env.SMTP_PASS = "test";
  process.env.MAIL_FROM = "TestPilot <test@example.com>";
  process.env.GITHUB_CLIENT_ID = "test-client-id";
  process.env.GITHUB_CLIENT_SECRET = "test-client-secret";
  process.env.PUBLIC_API_URL = "https://test-pilot-backend.vercel.app";

  vi.stubGlobal("fetch", fetchMock);
  const provider = await import("../../src/providers/github");
  exchangeGithubCode = provider.exchangeGithubCode;
  signGithubState = provider.signGithubState;
  verifyGithubState = provider.verifyGithubState;
});

beforeEach(() => fetchMock.mockReset());
afterEach(() => vi.restoreAllMocks());

describe("GitHub OAuth provider", () => {
  it("exchanges code and validates user and verified email responses", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "access" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 42, login: "pilot", name: null }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { email: "pilot@example.com", primary: true, verified: true },
      ]), { status: 200 }));

    await expect(exchangeGithubCode("one-time-code")).resolves.toEqual({
      id: "42",
      email: "pilot@example.com",
      name: "pilot",
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const tokenRequest = fetchMock.mock.calls[0][1] as RequestInit;
    expect(tokenRequest.headers).toMatchObject({ "Content-Type": "application/x-www-form-urlencoded" });
    expect(tokenRequest.signal).toBeInstanceOf(AbortSignal);
  });

  it("converts non-success GitHub responses into a controlled auth error", async () => {
    fetchMock.mockResolvedValueOnce(new Response("denied", { status: 401 }));

    await expect(exchangeGithubCode("bad-code")).rejects.toMatchObject({
      code: "SOCIAL_TOKEN_INVALID",
      status: 401,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects malformed email API responses instead of throwing a TypeError", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "access" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 42, login: "pilot", name: "Pilot" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Requires authentication" }), { status: 200 }));

    await expect(exchangeGithubCode("one-time-code")).rejects.toMatchObject({
      code: "SOCIAL_TOKEN_INVALID",
      status: 401,
    });
  });

  it("signs and verifies state with the configured OAuth-specific secret", () => {
    const signedState = signGithubState("mobile-state");

    expect(verifyGithubState(signedState)).toBe("mobile-state");
    expect(() => verifyGithubState(`mobile-state.${Date.now() + 60_000}.invalid`)).toThrow();
  });
});
