GAEL-TECH 2.0 — SOURCE PACKAGE

This package contains the existing GAEL-TECH frontend and Cloudflare Worker source, organized for deployment.

FILES TO PUBLISH TO THE ROOT OF THE GITHUB REPOSITORY:
  index.html
  login.html
  register.html
  dashboard.html
  admin.html
  payment.html

FILES TO DEPLOY TO CLOUDFLARE WORKERS:
  worker.js
  wrangler.toml

IMPORTANT:
- This is source code, not a deployment to your accounts.
- The Firebase service-account JSON must be configured as a Cloudflare Worker secret named FIREBASE_SERVICE_ACCOUNT. Never commit it to GitHub or send it in chat.
- Configure Firebase Authentication Email/Password and add gaelpro1.github.io as an authorized domain.
- The registration form does not send an SMS OTP. The phone number is collected as profile/contact information only.
- Do not claim that live payments, withdrawals, balances, or referral commissions work until the deployed backend and Firestore rules have been verified.

LIVE SITE BASE:
  https://gaelpro1.github.io/gael-tech-new/
WORKER BASE CONFIGURED IN FRONTEND:
  https://gael-tech-admin-v4.gaelmpango080.workers.dev
HEALTH CHECK AFTER DEPLOYMENT:
  https://gael-tech-admin-v4.gaelmpango080.workers.dev/health
