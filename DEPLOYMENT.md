# GAEL TECH unified dashboard release — repaired

## Included frontend files
- `index.html` — member-facing page.
- `login.html` — sign-in and password reset.
- `register.html` — account creation and SMS phone verification.
- `payment.html` — registration payment submission.
- `dashboard.html` — role-aware dashboard entry point.
- `admin.html` — administrator dashboard. Uses Firebase Authentication and Worker API; no Realtime Database `users/{uid}` profile dependency.
- `worker.js` — Cloudflare Worker API.
- `wrangler.toml` — Wrangler configuration.
- `smoke-test.mjs` — local route and CORS tests.

## Deploy backend
1. Confirm the Cloudflare Worker name/hostname: `gael-tech-backend` / `gael-tech-backend.gaelmpango080.workers.dev`.
2. Authenticate Wrangler with the Cloudflare account that owns that Worker.
3. Configure the Worker secret `FIREBASE_SERVICE_ACCOUNT` with the service-account JSON for Firebase project `gael-tech`. Do not put the JSON in source control or chat.
4. From this folder run `npx wrangler deploy`.
5. Open `https://gael-tech-backend.gaelmpango080.workers.dev/health`. Expected: JSON containing `success: true` and `status: \"online\"`.

## Deploy frontend
Publish all six HTML files (`index.html`, `login.html`, `register.html`, `payment.html`, `dashboard.html`, `admin.html`) to the root of the GitHub Pages repository at `https://gaelpro1.github.io`. Keep filenames unchanged because pages link to each other.

## Firebase and security requirements
- Firebase project: `gael-tech`. Configured administrator email: `gaelmpango080@gmail.com`.
- Firebase Authentication authorized domains must include `gaelpro1.github.io`.
- Firestore must be enabled; the Worker service account must have required Firestore permissions.
- Worker admin endpoints require a valid Firebase ID token and the configured administrator email. Email verification is not required by this repaired build.
- Worker CORS allowlist is `https://gaelpro1.github.io`; update `CONFIG.ALLOWED_ORIGIN` in `worker.js` and redeploy if the published origin changes.

## Local verification
Run `node --check worker.js` and `node smoke-test.mjs`. These checks do not prove that the live Cloudflare Worker has been updated, nor do they test real Firebase sign-in, Firestore access, SMS delivery, or payment processing.

## Deployment boundary
This archive is prepared locally and is not published to the user's accounts. The owner must deploy it while authenticated to their own Cloudflare and GitHub accounts. Never share the Firebase service-account private key.
