import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { requestIdMiddleware } from "./middleware/requestId.middleware";
import { globalLimiter } from "./middleware/rateLimit.middleware";
import { errorMiddleware } from "./middleware/error.middleware";
import authRoutes from "./routes/auth.routes";
import meRoutes from "./routes/me.routes";
import publicRoutes from "./routes/public.routes";

export const app = express();

// Vercel (and most hosts) always sit in front as a proxy; trust its X-Forwarded-* headers
// there so rate limiting and req.ip see the real client, not the proxy's address.
app.set("trust proxy", env.NODE_ENV === "production" || process.env.VERCEL ? 1 : false);
app.use(helmet());
app.use(express.json({ limit: "16kb" }));
app.use(requestIdMiddleware);
app.use(globalLimiter);

const BOOTED_AT = new Date().toISOString();

app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    message: "TestPilot backend is running",
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
    commitMessage: process.env.VERCEL_GIT_COMMIT_MESSAGE ?? null,
    bootedAt: BOOTED_AT,
    time: new Date().toISOString(),
  });
});

app.get("/v1/health", (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get("/internal/cron/cleanup", async (req, res, next) => {
  if (!env.CRON_SECRET || req.headers.authorization !== `Bearer ${env.CRON_SECRET}`) {
    return res.status(401).json({ error: "unauthorized" });
  }
  try {
    const { runHousekeeping } = await import("./jobs/housekeeping");
    const result = await runHousekeeping();
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

app.use("/v1/auth", authRoutes);
app.use("/v1/me", meRoutes);
app.use("/v1", publicRoutes);

if (env.NODE_ENV !== "production") {
  app.get("/dev/google-test", (_req, res) => {
    res.type("html").send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Google sign-in test</title>
  <script src="https://accounts.google.com/gsi/client" async defer></script>
</head>
<body style="font-family:system-ui,sans-serif;max-width:500px;margin:60px auto;">
  <h2>Google sign-in test</h2>
  <div id="g_id_onload"
       data-client_id="${env.GOOGLE_WEB_CLIENT_ID}"
       data-callback="handleCredentialResponse">
  </div>
  <div class="g_id_signin" data-type="standard"></div>
  <p>ID token (copy this and send it back):</p>
  <textarea id="tokenBox" rows="10" style="width:100%;word-break:break-all;"></textarea>
  <script>
    function handleCredentialResponse(response) {
      document.getElementById('tokenBox').value = response.credential;
    }
  </script>
</body>
</html>`);
  });
}

app.use(errorMiddleware);

export default app;
