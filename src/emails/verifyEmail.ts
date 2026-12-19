import { renderLayout, COLORS } from "./layout";

export function verifyEmailTemplate(code: string) {
  const bodyHtml = `
    <h1 style="font-size:18px;margin:0 0 16px;color:${COLORS.textPrimary};">Verify your email</h1>
    <p style="margin:0 0 16px;color:${COLORS.textPrimary};">Enter this code in TestPilot to verify your email address:</p>
    <p style="margin:0 0 20px;text-align:center;">
      <span style="display:inline-block;font-family:'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:${COLORS.yellow500};background:${COLORS.surface2};border:1px solid ${COLORS.outline};padding:16px 24px;border-radius:12px;">${code}</span>
    </p>
    <p style="margin:0 0 8px;color:${COLORS.textSecondary};">It expires in 10 minutes.</p>
    <p style="margin:16px 0 0;color:${COLORS.textTertiary};font-size:13px;">If you didn't create a TestPilot account, you can safely ignore this email.</p>
  `;

  return {
    subject: `Your TestPilot code: ${code}`,
    text: `Your TestPilot verification code is ${code}.\nIt expires in 10 minutes.\n\nIf you didn't create a TestPilot account, ignore this email.`,
    html: renderLayout({ preheader: `Your TestPilot code: ${code}`, bodyHtml }),
  };
}
