import { renderLayout, renderButton, COLORS } from "./layout";

export function resetPasswordTemplate(link: string) {
  const bodyHtml = `
    <h1 style="font-size:18px;margin:0 0 16px;color:${COLORS.textPrimary};">Reset your password</h1>
    <p style="margin:0 0 16px;color:${COLORS.textPrimary};">We got a request to reset your TestPilot password. Tap below to set a new one:</p>
    ${renderButton("Reset password", link)}
    <p style="margin:16px 0 0;color:${COLORS.textSecondary};">This link works once and expires in 30 minutes.</p>
    <p style="margin:8px 0 0;color:${COLORS.textTertiary};font-size:13px;">If you didn't ask for this, you can safely ignore this email — your password won't change.</p>
  `;

  return {
    subject: "Reset your TestPilot password",
    text: `Reset your password: ${link}\n\nThis link works once and expires in 30 minutes.\nIf you didn't ask for this, you can ignore it.`,
    html: renderLayout({ preheader: "Reset your TestPilot password", bodyHtml }),
  };
}
