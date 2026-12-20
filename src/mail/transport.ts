import nodemailer from "nodemailer";
import { env } from "../config/env";
import { logger } from "../utils/logger";

export const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  requireTLS: env.SMTP_PORT !== 465,
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  connectionTimeout: 8_000,
  greetingTimeout: 8_000,
  socketTimeout: 15_000,
});

export async function verifyTransport(): Promise<void> {
  try {
    await transport.verify();
    logger.info("SMTP transport verified");
  } catch (err) {
    logger.error({ err }, "SMTP transport verification failed");
  }
}
