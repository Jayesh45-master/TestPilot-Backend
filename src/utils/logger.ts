import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "password",
      "newPassword",
      "currentPassword",
      "refreshToken",
      "idToken",
      "code",
      "token",
      "*.password",
      "*.refreshToken",
      "*.token",
      "*.code",
    ],
    censor: "[redacted]",
  },
});
