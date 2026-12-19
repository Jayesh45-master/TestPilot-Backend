import { renderLayout, COLORS } from "./layout";

export function welcomeTemplate(name: string) {
  const bodyHtml = `
    <h1 style="font-size:18px;margin:0 0 16px;color:${COLORS.textPrimary};">Welcome to TestPilot, ${name}</h1>
    <p style="margin:0 0 16px;color:${COLORS.textPrimary};">Your email is verified and your account is ready.</p>
    <p style="margin:0 0 16px;color:${COLORS.textSecondary};">Your settings and plan now follow you across phones. Your tests, recordings and logs still stay on-device — they never touch our servers.</p>
    <p style="margin:16px 0 0;color:${COLORS.textTertiary};font-size:13px;">You can delete your account at any time from Settings → Account.</p>
  `;

  return {
    subject: "Welcome to TestPilot",
    text: `Welcome to TestPilot, ${name}.\n\nYour email is verified and your account is ready. Your settings and plan now follow you across phones. Tests, recordings and logs still stay on your phone.`,
    html: renderLayout({ preheader: "Your TestPilot account is ready", bodyHtml }),
  };
}
