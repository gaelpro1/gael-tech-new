# GAEL-TECH 2.0 — deployment guide

## 1. GitHub Pages frontend

Repository: `https://github.com/gaelpro1/gael-tech-new`
Published project URL: `https://gaelpro1.github.io/gael-tech-new/`

Upload these six files to the **repository root** (not a nested folder):
- `index.html`
- `login.html`
- `register.html`
- `dashboard.html`
- `admin.html`
- `payment.html`
- `terms.html`
- `privacy.html`

In GitHub → Settings → Pages, publish from branch `main`, folder `/ (root)` (or retain the repository's existing working Pages source if it is already correctly configured). Wait for the Pages deployment to complete.

The API CORS origin is the origin `https://gaelpro1.github.io` (a Pages project path such as `/gael-tech-new/` is not part of the browser Origin header).

## 2. Cloudflare Worker backend

Worker name in `wrangler.toml`: `gael-tech-admin-v4`.
Configured workers.dev host: `gael-tech-admin-v4.gaelmpango080.workers.dev`.

Before deploying, sign in to the Cloudflare account that owns this Worker. Install/use Wrangler, then from this directory run:

```sh
npx wrangler login
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT
npx wrangler deploy
```

When prompted for `FIREBASE_SERVICE_ACCOUNT`, paste the service-account JSON for Firebase project `gael-tech`. Treat it as a password: do not put it in source code, GitHub, screenshots, or chat. The service account needs the Firestore permissions required by the Worker.

Verify:

`https://gael-tech-admin-v4.gaelmpango080.workers.dev/health`

Expected response is JSON indicating `success: true` and `status: online`.

## 3. Firebase setup

In Firebase project `gael-tech`:
- Enable Authentication → Sign-in method → Email/Password.
- Add `gaelpro1.github.io` under Authentication → Settings → Authorized domains.
- Ensure Firestore is enabled.
- Ensure the Worker service account has appropriate Firestore access.
- Review Firestore rules and test them; never make the entire database publicly readable/writable.

The configured administrator email in the Worker is `gaelmpango080@gmail.com`. Confirm that this exact account exists in Firebase Authentication and that access is protected by the Worker-side admin check.

## 4. Registration behavior

Registration collects a phone number as contact information, but this build does not send SMS or OTP verification. Email/password authentication remains the login mechanism.

## 5. Local checks

Run:

```sh
node --check worker.js
node smoke-test.mjs
```

The smoke test checks the health route, unauthenticated protection on member/admin routes, and CORS preflight behavior. Passing it does **not** verify live Firebase credentials, Firestore permissions, real sign-in, payment provider integration, or a production deployment.

## 6. Live acceptance checklist

After deploying both frontend and backend, test with a non-admin test account:
1. Open `https://gaelpro1.github.io/gael-tech-new/`.
2. Register with email/password and a phone number; confirm no SMS/OTP step appears.
3. Sign in and open the member dashboard.
4. Confirm dashboard data loads from the live Worker (no `Not found` error).
5. Submit a test payment/deposit request only using a real configured payment process; verify its pending state in the admin panel.
6. Approve/reject only after confirming the payment externally.
7. Test referral attribution with two controlled test accounts.
8. Test withdrawal requests and admin review without transferring real funds until the workflow is verified.

If any step fails, capture the exact page, browser error, and Worker logs. Do not share passwords, Firebase private keys, or payment secrets.


## 7. v19.4 additions
- Member profile editing uses the existing authenticated `PATCH /api/member/profile` Worker route.
- Password changes use Firebase reauthentication and `updatePassword`; password reset remains available from login.
- Member help/FAQ is included in the dashboard and links to the existing administrator contact address.
- Terms and privacy information pages are included. Review and legally approve these documents before public launch.


Customer service contact configured in the member support area, admin Support Center, login, registration, payment, terms and privacy pages: WhatsApp +243 844 127 359 (https://wa.me/243844127359). Confirm the number is registered on WhatsApp and controlled by GAEL TECH before publishing.


## GAEL TECH Admin v21.0 additions

- Member support tickets are stored in the Firestore `supportTickets` collection.
- Members create and view their own tickets through `/member/support-tickets`.
- The configured administrator reviews, replies, and updates status through `/admin/support-tickets`.
- Ticket updates are recorded in the existing `adminLogs` audit collection.
- Financial reports can export support ticket records alongside the other datasets.

Deploy order: deploy the updated `worker.js` to the existing Cloudflare Worker first, then publish the updated frontend files to GitHub Pages. Keep the existing `FIREBASE_SERVICE_ACCOUNT` secret and Firebase configuration unchanged. Do not add broad Firestore client write permissions; ticket writes are performed by the authenticated Worker using the existing service account.

Still intentionally not enabled in v21.0: multi-administrator role provisioning (requires a secure Firebase custom-claims/admin identity design), editable payment-method configuration (requires a controlled server-side settings schema and migration), receipt file uploads (requires Firebase Storage bucket/rules and upload limits), and automated scheduled backups. The current CSV export is a manual data export, not an automated backup or recovery system.

## Member Dashboard v22.0 additions
- Deposit proof upload to Firebase Storage (`deposit-proofs/{uid}/...`), with the proof URL/path recorded on the deposit request.
- Referral pending count and commission history; copy referral code/link controls.
- Wallet recent-movement cards, CSV statement export and print action.
- Withdrawal history includes available rejection reason/payment date fields when returned by the backend.
- Member support ticket conversation thread and member replies.
- Mark-all-notifications-read control.

### Required Firebase Storage setup for deposit receipts
1. In Firebase Console, open Storage and confirm Storage is enabled for the `gael-tech` project.
2. Publish the included `firebase.storage.rules` ruleset.
3. The rules allow the authenticated member to upload/read their own receipt and allow `gaelmpango080@gmail.com` to read receipts for review. No overwrite/delete is allowed from the client.
4. Deploy the updated `worker.js` to the existing Cloudflare Worker. The Worker now saves `proofUrl` and `proofPath` on deposit requests and supports authenticated member replies to their own support tickets.

If Storage is not enabled or the rules are not published, receipt upload will fail safely and the deposit request will not be submitted.


## v22.2 final audit notes

The admin Overview now handles optional Firestore collection read failures independently. A failure reading an optional collection is surfaced as a dashboard warning; failure reading the essential `users` collection returns a clear API error. The frontend also displays API/data warnings rather than silently leaving zero-valued cards. This is a local code fix and still requires authenticated verification against the production Firebase project after deployment.
