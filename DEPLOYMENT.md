# GAEL TECH deployment package

## Files
- `index.html`: member-facing website (GitHub Pages root)
- `admin.html`: admin dashboard (uses the same Cloudflare Worker API)
- `worker.js`: Cloudflare Worker API
- `wrangler.toml`: Worker deployment configuration

## Required setup before deployment

1. Confirm the Firebase project is `gael-tech` and the administrator account is `gaelmpango080@gmail.com`.
2. In Google Cloud/Firebase, create or select a service account for the `gael-tech` project and grant only the Firestore permissions the application requires. Download its JSON key securely. Do not commit it to GitHub or paste it into chat.
3. From this directory, authenticate Wrangler with the Cloudflare account that owns `gael-tech-backend.gaelmpango080.workers.dev`.
4. Add the service account JSON as a Cloudflare Worker secret:

   `npx wrangler secret put FIREBASE_SERVICE_ACCOUNT`

   Paste the complete service-account JSON when prompted. Do not place it in `wrangler.toml`, source code, or GitHub.

5. Deploy:

   `npx wrangler deploy`

6. Confirm the health endpoint returns JSON with `success: true` and `status: "online"`:

   `https://gael-tech-backend.gaelmpango080.workers.dev/health`

7. Publish `index.html`, `dashboard.html`, `login.html`, `register.html`, `payment.html`, and `admin.html` to the GitHub Pages repository configured for `https://gaelpro1.github.io`. The admin dashboard is available at `/admin.html`.

## Important security notes
- The Worker checks Firebase ID tokens using Firebase Identity Toolkit and verifies the configured admin email plus verified-email status for admin routes.
- Firestore access uses the `FIREBASE_SERVICE_ACCOUNT` secret. Keep this secret private and rotate it if it has ever been exposed.
- The Worker CORS allowlist is `https://gaelpro1.github.io`. If the site is served from a different origin or custom domain, update `CONFIG.ALLOWED_ORIGIN` in `worker.js` and redeploy.
- Firebase Authentication authorized domains must include `gaelpro1.github.io`.
- Ensure Firestore is enabled in the `gael-tech` Firebase project.

## What has and has not been verified
- JavaScript syntax checks and basic local Worker health/CORS checks are performed on this package.
- Live Firebase authentication, Firestore reads/writes, Cloudflare deployment, GitHub Pages publication, and end-to-end financial/admin workflows still require the owner's Cloudflare and Firebase accounts and must be tested after deployment.

## Local checks

Run the static syntax checks and local route/CORS smoke tests before deployment:

```sh
node --check worker.js
node smoke-test.mjs
```

The smoke test deliberately checks that protected member/admin endpoints reject requests without a Firebase ID token. It does not test a real signed-in user, Firestore access, payment workflows, or a live Cloudflare deployment.

## Deployment boundary

This package is prepared for deployment, but it is not published or live from this workspace. Publishing requires access to the owner's Cloudflare and GitHub accounts, plus the private Firebase service-account secret. Never send the service-account JSON or private key in chat. The account owner must configure the secret and run the deployment commands while signed in to their own accounts.


## Frontend pages

Upload all five HTML files to the same GitHub Pages repository root:
- `index.html` — member dashboard
- `login.html` — sign-in and password reset
- `register.html` — account creation and SMS phone verification
- `payment.html` — registration fee submission
- `admin.html` — administrator dashboard

Keep these filenames unchanged because the pages link to one another.
All frontend API calls use the same Cloudflare Worker:
`https://gael-tech-backend.gaelmpango080.workers.dev`.

The registration flow creates the Firebase Authentication account first, verifies the phone by SMS, then asks the Worker to create the Firestore profile and referral records. The payment page submits registration payments through `/api/member/registration-payment`.
