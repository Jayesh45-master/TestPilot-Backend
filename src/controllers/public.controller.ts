import { Request, Response } from "express";
import path from "node:path";
import fs from "node:fs";
import { env } from "../config/env";

const STATIC_DIR = path.join(__dirname, "..", "..", "static");

export function healthHandler(_req: Request, res: Response) {
  res.json({ status: "ok", time: new Date().toISOString() });
}

export function modelManifestHandler(_req: Request, res: Response) {
  const file = path.join(STATIC_DIR, "model-manifest.json");
  res.type("application/json").send(fs.readFileSync(file, "utf8"));
}

export function appLatestHandler(_req: Request, res: Response) {
  const file = path.join(STATIC_DIR, "app-latest.json");
  res.type("application/json").send(fs.readFileSync(file, "utf8"));
}

export function termsHandler(_req: Request, res: Response) {
  const file = path.join(STATIC_DIR, "legal", "terms.html");
  res.type("html").send(fs.readFileSync(file, "utf8"));
}

export function privacyHandler(_req: Request, res: Response) {
  const file = path.join(STATIC_DIR, "legal", "privacy.html");
  res.type("html").send(fs.readFileSync(file, "utf8"));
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
