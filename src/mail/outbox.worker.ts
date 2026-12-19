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

async function send(to: string, template: { subject: string; text: string; html: string }): Promise<void> {
  try {
    const info = await transport.sendMail({ from: env.MAIL_FROM, to, ...template });
    if (env.NODE_ENV !== "production") {
      const previewUrl = nodemailer.getTestMessageUrl(info as unknown as Parameters<typeof nodemailer.getTestMessageUrl>[0]);
      if (previewUrl) logger.info({ previewUrl }, "dev email preview");
    }
  } catch (err) {
    logger.error({ err, to }, "failed to send email");
    throw err;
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
