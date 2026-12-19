import { renderLayout, COLORS } from "./layout";

export function passwordChangedTemplate(when: Date = new Date()) {
  const whenStr = when.toUTCString();

  const bodyHtml = `
    <h1 style="font-size:18px;margin:0 0 16px;color:${COLORS.textPrimary};">Your password was changed</h1>
    <p style="margin:0 0 16px;color:${COLORS.textPrimary};">Your TestPilot password was changed on <strong>${whenStr}</strong>.</p>
    <p style="margin:0 0 16px;color:${COLORS.textSecondary};">All other devices were signed out as a precaution.</p>
    <p style="margin:16px 0 0;color:${COLORS.sevHigh};font-size:13px;">Not you? Reset your password right away from the login screen.</p>
  `;

  return {
    subject: "Your TestPilot password was changed",
    text: `Your password was changed on ${whenStr}.\nAll other devices were signed out as a precaution.\n\nNot you? Reset your password now.`,
    html: renderLayout({ preheader: "Your TestPilot password was changed", bodyHtml }),
  };
}
