import { renderLayout, COLORS } from "./layout";

export interface LoginAlertInfo {
  deviceName: string;
  location: string;
  ip: string;
  when: Date;
}

export function newLoginTemplate({ deviceName, location, ip, when }: LoginAlertInfo) {
  const whenStr = when.toUTCString();

  const bodyHtml = `
    <h1 style="font-size:18px;margin:0 0 16px;color:${COLORS.textPrimary};">New login to your account</h1>
    <p style="margin:0 0 16px;color:${COLORS.textPrimary};">Your TestPilot account was just signed in to.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${COLORS.surface2};border:1px solid ${COLORS.outline};border-radius:12px;margin:0 0 16px;">
      <tr>
        <td style="padding:16px 20px;color:${COLORS.textSecondary};font-size:14px;">
          <p style="margin:0 0 8px;"><strong style="color:${COLORS.textPrimary};">Device:</strong> ${deviceName}</p>
          <p style="margin:0 0 8px;"><strong style="color:${COLORS.textPrimary};">Location:</strong> ${location}</p>
          <p style="margin:0 0 8px;"><strong style="color:${COLORS.textPrimary};">IP address:</strong> ${ip}</p>
          <p style="margin:0;"><strong style="color:${COLORS.textPrimary};">Time:</strong> ${whenStr}</p>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0 0;color:${COLORS.sevHigh};font-size:13px;">Wasn't you? Reset your password immediately and sign out of all devices from Settings → Account.</p>
  `;

  return {
    subject: "New login to your TestPilot account",
    text: `Your TestPilot account was just signed in to.\n\nDevice: ${deviceName}\nLocation: ${location}\nIP address: ${ip}\nTime: ${whenStr}\n\nWasn't you? Reset your password immediately and sign out of all devices.`,
    html: renderLayout({ preheader: "New login to your TestPilot account", bodyHtml }),
  };
}
