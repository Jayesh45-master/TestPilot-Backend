import { renderLayout, COLORS } from "./layout";

export function accountDeletedTemplate() {
  const bodyHtml = `
    <h1 style="font-size:18px;margin:0 0 16px;color:${COLORS.textPrimary};">Your account was deleted</h1>
    <p style="margin:0 0 16px;color:${COLORS.textPrimary};">Your TestPilot account and all associated data (name, email, settings, sessions) have been permanently deleted.</p>
    <p style="margin:0 0 16px;color:${COLORS.textSecondary};">Tests, recordings, logs and anything else stored on your phone are untouched — they were never on our servers.</p>
    <p style="margin:16px 0 0;color:${COLORS.sevHigh};font-size:13px;">If you didn't do this, contact support immediately.</p>
  `;

  return {
    subject: "Your TestPilot account was deleted",
    text: "Your TestPilot account and all associated data have been permanently deleted.\n\nTests and recordings on your phone are untouched — they were never on our servers.\n\nIf you didn't do this, contact support immediately.",
    html: renderLayout({ preheader: "Your TestPilot account was deleted", bodyHtml }),
  };
}
