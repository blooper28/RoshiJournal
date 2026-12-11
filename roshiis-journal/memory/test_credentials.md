# Test credentials

Owner login (checked on the server only):

- Owner ID: `roshii` (case-insensitive)
- Password: `quiet-shelves`

Only a salted PBKDF2-SHA256 hash of these lives in `frontend/server/journal-api.ts`
(`DEFAULT_OWNER_HASH`). To change them, set secret env vars `OWNER_ID` and `OWNER_PASSWORD` on the
host (Netlify: Site configuration → Environment variables; Cloudflare: Settings → Variables and
Secrets), then set `E2E_OWNER_ID` / `E2E_OWNER_PASSWORD` for Playwright.
