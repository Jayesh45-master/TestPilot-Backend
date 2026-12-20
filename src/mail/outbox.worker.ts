import nodemailer from "nodemailer";
import { transport } from "./transport";
import { env } from "../config/env";
import { verifyEmailTemplate } from "../emails/verifyEmail";
import { resetPasswordTemplate } from "../emails/resetPassword";
import { passwordChangedTemplate } from "../emails/passwordChanged";
import { accountDeletedTemplate } from "../emails/accountDeleted";
import { welcomeTemplate } from "../emails/welcome";
import { newLoginTemplate, LoginAlertInfo } from "../emails/newLogin";
import { logger } from "../utils/logger";
import { prisma } from "../utils/prisma";
import { ApiError } from "../utils/errors";

async function send(to: string, template: { subject: string; text: string; html: string }): Promise<void> {
  const reservation = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1414288467)`;
    const sentInWindow = await tx.loginAttempt.count({
      where: {
        kind: "email_sent",
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });
    if (sentInWindow >= env.EMAIL_DAILY_CAP) {
      throw new ApiError(503, "EMAIL_TEMPORARILY_UNAVAILABLE", "We can't send emails right now. Try again later.");
    }
    return tx.loginAttempt.create({
      data: { email: to, kind: "email_sent", success: false },
    });
  });

  let info: Awaited<ReturnType<typeof transport.sendMail>>;
  try {
    info = await transport.sendMail({ from: env.MAIL_FROM, to, ...template });
  } catch (err) {
    logger.error({ err, to }, "failed to send email");
    throw err;
  }

  try {
    await prisma.loginAttempt.update({
      where: { id: reservation.id },
      data: { success: true },
    });
  } catch (err) {
    logger.error({ err, emailAttemptId: reservation.id }, "email sent but daily cap record could not be updated");
  }

  if (env.NODE_ENV !== "production") {
    const previewUrl = nodemailer.getTestMessageUrl(info as unknown as Parameters<typeof nodemailer.getTestMessageUrl>[0]);
    if (previewUrl) logger.info({ previewUrl }, "dev email preview");
  }
}

export async function sendVerifyEmailCode(to: string, code: string): Promise<void> {
  await send(to, verifyEmailTemplate(code));
}

export async function sendResetPasswordLink(to: string, link: string): Promise<void> {
  await send(to, resetPasswordTemplate(link));
}

export async function sendPasswordChangedNotice(to: string): Promise<void> {
  await send(to, passwordChangedTemplate());
}

export async function sendAccountDeletedNotice(to: string): Promise<void> {
  await send(to, accountDeletedTemplate());
}

export async function sendWelcomeEmail(to: string, name: string): Promise<void> {
  await send(to, welcomeTemplate(name));
}

export async function sendNewLoginAlert(to: string, info: LoginAlertInfo): Promise<void> {
  await send(to, newLoginTemplate(info));
}

export async function sendSafely(sendNotice: () => Promise<void>): Promise<void> {
  try {
    await sendNotice();
  } catch (err) {
    logger.warn({ err }, "non-critical email failed (ignored)");
  }
}
