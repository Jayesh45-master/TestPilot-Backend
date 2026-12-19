export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  retryAfterSec?: number;
  extraData?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    extra?: { fields?: Record<string, string>; retryAfterSec?: number; extraData?: Record<string, unknown> }
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = extra?.fields;
    this.retryAfterSec = extra?.retryAfterSec;
    this.extraData = extra?.extraData;
  }
}

export const Errors = {
  validation: (fields: Record<string, string>) =>
    new ApiError(422, "VALIDATION_ERROR", "Some fields are invalid.", { fields }),
  emailTaken: () =>
    new ApiError(409, "EMAIL_TAKEN", "This email already has an account."),
  invalidCredentials: () =>
    new ApiError(401, "INVALID_CREDENTIALS", "Email or password is wrong. Try again or reset your password."),
  emailNotVerified: () =>
    new ApiError(403, "EMAIL_NOT_VERIFIED", "Verify your email first. We sent a code."),
  tooManyAttempts: (retryAfterSec: number) =>
    new ApiError(429, "TOO_MANY_ATTEMPTS", "Too many tries. Wait a few minutes or reset your password.", { retryAfterSec }),
  codeInvalid: () =>
    new ApiError(400, "CODE_INVALID", "That code is wrong. Check the email and try again."),
  codeExpired: () =>
    new ApiError(410, "CODE_EXPIRED", "This code expired. We sent a new one."),
  resetTokenInvalid: () =>
    new ApiError(400, "RESET_TOKEN_INVALID", "This link isn't valid. Request a new one."),
  resetTokenExpired: () =>
    new ApiError(410, "RESET_TOKEN_EXPIRED", "This link expired. Request a new one."),
  sessionRevoked: () =>
    new ApiError(401, "SESSION_REVOKED", "Your session expired. Log in again."),
  internal: () =>
    new ApiError(500, "INTERNAL", "Something went wrong on our side. Try again."),
};
