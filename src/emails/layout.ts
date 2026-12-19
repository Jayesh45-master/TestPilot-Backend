// Shared HTML wrapper for every TestPilot email — matches the app's dark
// graphite + crash-test yellow design system (see TestPilot Design Prompt, Part A).
// LOGO_URL is a text-based placeholder until the real logo file is provided —
// swap it (and keep an <img> fallback) once we have the asset.

export const COLORS = {
  surface0: "#0F1012",
  surface1: "#17181B",
  surface2: "#1E2024",
  surface3: "#26282D",
  outline: "#3A3D44",
  textPrimary: "#F2F2F3",
  textSecondary: "#A7ABB3",
  textTertiary: "#7A7E87",
  textOnYellow: "#17181B",
  yellow500: "#F5C400",
  yellow600: "#CCA300",
  sevCritical: "#FF5A4E",
  sevHigh: "#FF8A3D",
  sevMedium: "#F2B233",
  success: "#3DBE7A",
};

export const LOGO_URL = "https://testpilot-dev.vercel.app/email/testpilot-logo-email.png";
export const ICON_URL = "https://testpilot-dev.vercel.app/email/testpilot-icon-192.png";

interface LayoutOptions {
  preheader?: string;
  bodyHtml: string;
}

function renderLogo(): string {
  if (LOGO_URL) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;">
      <tr>
        <td style="border-radius:12px;overflow:hidden;line-height:0;">
          <img src="${LOGO_URL}" alt="TestPilot" height="48" style="display:block;border:0;border-radius:12px;" />
        </td>
      </tr>
    </table>`;
  }
  // Text wordmark fallback, styled like the Archivo Black logotype, with a small
  // quartered crash-test target rendered in table cells (logo file not supplied yet).
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;vertical-align:middle;">
    <tr>
      <td style="padding-right:10px;">
        <table role="presentation" width="22" height="22" cellpadding="0" cellspacing="0" style="border:2px solid ${COLORS.yellow500};border-radius:50%;">
          <tr>
            <td width="11" height="11" style="background-color:${COLORS.yellow500};border-radius:11px 0 0 0;"></td>
            <td width="11" height="11" style="background-color:transparent;"></td>
          </tr>
          <tr>
            <td width="11" height="11" style="background-color:transparent;"></td>
            <td width="11" height="11" style="background-color:${COLORS.yellow500};border-radius:0 0 11px 0;"></td>
          </tr>
        </table>
      </td>
      <td>
        <span style="font-family:Arial Black,Arial,sans-serif;font-weight:900;font-size:20px;letter-spacing:-0.3px;color:${COLORS.textPrimary};">TestPilot</span>
      </td>
    </tr>
  </table>`;
}

export function renderLayout({ preheader, bodyHtml }: LayoutOptions): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>TestPilot</title>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.surface0};font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>` : ""}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${COLORS.surface0};padding:32px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:${COLORS.surface1};border-radius:16px;overflow:hidden;max-width:480px;width:100%;border:1px solid ${COLORS.outline};">
          <tr>
            <td style="background-color:${COLORS.surface2};padding:24px 32px;text-align:left;border-bottom:1px solid ${COLORS.outline};">
              ${renderLogo()}
            </td>
          </tr>
          <tr>
            <td style="padding:32px;color:${COLORS.textPrimary};font-size:15px;line-height:1.6;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;border-top:1px solid ${COLORS.outline};color:${COLORS.textTertiary};font-size:12px;line-height:1.5;">
              <p style="margin:0;">TestPilot — install your app. The phone tests it by itself.</p>
              <p style="margin:4px 0 0;">You're receiving this because you have a TestPilot account.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderButton(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr>
    <td style="border-radius:14px;background-color:${COLORS.yellow500};">
      <a href="${href}" target="_blank" style="display:inline-block;padding:14px 28px;color:${COLORS.textOnYellow};text-decoration:none;font-weight:700;font-size:15px;border-radius:14px;">${label}</a>
    </td>
  </tr>
</table>`;
}

export function renderSeverityTag(label: string, color: string): string {
  return `<span style="display:inline-block;padding:4px 10px;border-radius:8px;background-color:${color}1f;color:${color};font-size:13px;font-weight:600;">${label}</span>`;
}
