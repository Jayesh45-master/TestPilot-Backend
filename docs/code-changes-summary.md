# Backend Code Changes

## Model manifest

- **Manifest ID:** `decision-llm`
- Added the R2 manifest copy at `src/static/model-manifest.json` and updated `static/model-manifest.json`.
- `GET /v1/model/manifest` serves the JSON publicly with `Content-Type: application/json` and `Cache-Control: public, max-age=300`.
- The app can read static files from the source static directory or the repository static directory.
- Model setup remains independent of this backend; the model URL points directly to R2.
- Model URL: `https://pub-0e006ef62eec4536a8a0a27dce517ace.r2.dev/gemma-4-E2B-it.litertlm`
- Version: `2026-12-20`
- Size: `2481831936` bytes
- SHA-256: `3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415`

## Sign-up recovery

- Sign-up still returns `EMAIL_TAKEN` for an existing verified account.
- If an account exists but is not verified, sign-up updates its name and password hash, invalidates the previous verification code, and sends a fresh code.

## Tests and verification

- Added an endpoint test for the manifest response, required model fields, content type, and cache header.
- Added a unit test for updating an existing unverified account and issuing a new verification code.
- The test suite and TypeScript build passed.
- The live manifest endpoint was checked and returned HTTP 200 with the expected model metadata.
- A real production sign-up/email delivery flow was not exercised.
