import { Request, Response } from "express";
import path from "node:path";
import fs from "node:fs";
import { env } from "../config/env";

const STATIC_DIR_CANDIDATES = [
  path.resolve(__dirname, "..", "static"),
  path.resolve(__dirname, "..", "..", "static"),
];

function readStaticJson(fileName: string): string {
  return readStaticFile(fileName);
}

function readStaticFile(...relativeParts: string[]): string {
  for (const staticDir of STATIC_DIR_CANDIDATES) {
    const file = path.join(staticDir, ...relativeParts);
    if (fs.existsSync(file)) {
      return fs.readFileSync(file, "utf8");
    }
  }
  throw new Error(`Static file not found: ${relativeParts.join("/")}`);
}

export function healthHandler(_req: Request, res: Response) {
  res.json({ status: "ok", time: new Date().toISOString() });
}

export function modelManifestHandler(_req: Request, res: Response) {
  res.set("Cache-Control", "public, max-age=300");
  res.type("application/json").send(readStaticJson("model-manifest.json"));
}

export function appLatestHandler(_req: Request, res: Response) {
  res.type("application/json").send(readStaticJson("app-latest.json"));
}

export function termsHandler(_req: Request, res: Response) {
  res.type("html").send(readStaticFile("legal", "terms.html"));
}

export function privacyHandler(_req: Request, res: Response) {
  res.type("html").send(readStaticFile("legal", "privacy.html"));
}

export function resetRedirectHandler(req: Request, res: Response) {
  const token = String(req.query.token ?? "");
  const safeToken = encodeURIComponent(token);
  const deepLink = `${env.APP_SCHEME}://reset?token=${safeToken}`;

  res.type("html").send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Opening TestPilot…</title>
  <meta http-equiv="refresh" content="0; url=${deepLink}" />
</head>
<body style="font-family:system-ui,sans-serif;text-align:center;margin-top:80px;">
  <p>Opening TestPilot…</p>
  <p>If nothing happens, open this link on the phone where TestPilot is installed.</p>
  <a href="${deepLink}">Open TestPilot</a>
</body>
</html>`);
}
