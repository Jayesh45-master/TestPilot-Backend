import rateLimit from "express-rate-limit";
import { env } from "../config/env";

function limiter(windowMs: number, max: number) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Too many tries. Wait a few minutes.",
          retryAfterSec: Math.ceil(windowMs / 1000),
        },
      });
    },
  });
}

export const signupLimiter = limiter(60 * 60 * 1000, env.SIGNUP_LIMIT_PER_HOUR);

export const loginLimiter = limiter(5 * 60 * 1000, 30);

export const verifyLimiter = limiter(60 * 60 * 1000, 20);

export const resendLimiter = limiter(60 * 60 * 1000, 5);

export const refreshLimiter = limiter(60 * 60 * 1000, 60);

export const forgotPasswordLimiter = limiter(60 * 60 * 1000, 10);

export const globalLimiter = limiter(15 * 60 * 1000, 300);
