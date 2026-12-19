import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().optional().default(""),
  CRON_SECRET: z.string().optional().default(""),
  JWT_ACCESS_SECRET: z.string().min(16),
  CODE_PEPPER: z.string().min(16),
  ACCESS_TOKEN_TTL_SEC: z.coerce.number().default(900),
  REFRESH_TTL_DAYS_KEEP: z.coerce.number().default(30),
  REFRESH_TTL_HOURS_SESSION: z.coerce.number().default(24),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().min(1),
  SMTP_PASS: z.string().min(1),
  MAIL_FROM: z.string().min(1),
  PUBLIC_API_URL: z.string().min(1).default("http://localhost:4000"),
  APP_SCHEME: z.string().min(1).default("testpilot"),
  GOOGLE_WEB_CLIENT_ID: z.string().optional().default(""),
  GITHUB_CLIENT_ID: z.string().optional().default(""),
  GITHUB_CLIENT_SECRET: z.string().optional().default(""),
  EMAIL_DAILY_CAP: z.coerce.number().default(280),
});

export const env = envSchema.parse(process.env);
