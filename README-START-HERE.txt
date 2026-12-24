GAEL TECH — MEMBER DASHBOARD v22.0

This release updates the member dashboard and Cloudflare Worker.

Included:
- Firebase Storage payment proof upload (JPG/PNG/PDF, maximum 5 MB).
- Referral pending count, commission history, copy-code and copy-link controls.
- Wallet movement summary, CSV statement export and print view.
- Improved withdrawal history with rejection reason/payment date when provided by the backend.
- Member support ticket conversations and secure member replies.
- Mark-all-notifications-as-read.
- Existing member features, Firebase Auth, Worker API and WhatsApp support retained.

DEPLOY:
1. Publish firebase.storage.rules in Firebase Console > Storage > Rules.
2. Deploy worker.js to the existing Cloudflare Worker.
3. Upload the contents of this GAEL-TECH-2.0 folder to the GitHub Pages repository root.
4. Keep FIREBASE_SERVICE_ACCOUNT unchanged.

The Firebase Storage rules permit members to upload/read their own proof and the configured admin email to read proof files. Storage must be enabled. The updated Worker stores proof URL/path with each deposit and validates the Firebase Storage host and member folder.

LOCAL TESTS ONLY: Worker syntax, inline HTML scripts, duplicate IDs, ZIP integrity and smoke tests are checked locally. Live Firebase Storage, Firestore, Cloudflare deployment, real payment approval and browser end-to-end tests have not been performed.
