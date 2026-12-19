import { logger } from "./logger";

export async function lookupLocation(ip: string): Promise<string> {
  if (!ip || ip === "127.0.0.1" || ip === "::1" || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    return "Local network";
  }

  try {
    const res = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,regionName,country`);
    const data = (await res.json()) as { status: string; city?: string; regionName?: string; country?: string };

    if (data.status !== "success") return "Unknown location";

    return [data.city, data.regionName, data.country].filter(Boolean).join(", ") || "Unknown location";
  } catch (err) {
    logger.warn({ err, ip }, "geoip lookup failed");
    return "Unknown location";
  }
}
