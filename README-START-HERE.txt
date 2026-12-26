GAEL TECH v23.10.0 — UPDATED PACKAGE

GAEL TECH — FINAL AUDIT RELEASE v22.2

This package contains the complete website and Cloudflare Worker source.

FINAL OVERVIEW RELIABILITY FIX:
- The admin Overview reads its statistics from the Worker's actual response shape.
- Worker dashboard reads now isolate optional Firestore collection failures so one unavailable optional collection does not blank all statistics.
- If the essential users collection cannot be read, the API returns a clear service error instead of presenting misleading zero values.
- The admin page now displays an on-screen warning when overview data is incomplete or the API request fails.

INCLUDED PLATFORM FEATURES:
- Member dashboard, registration, login and payment pages.
- Admin dashboard and member management.
- Registration payment, deposit and withdrawal review workflows.
- Referral, task, notification, wallet and support-ticket features.
- Member deposit proof upload using Firebase Storage.
- Member support conversations and replies.
- CSV exports and member statement tools.
- WhatsApp customer support: +243 844 127 359.

DEPLOYMENT:
1. Extract this ZIP.
2. Upload the CONTENTS of the GAEL-TECH-2.0 folder to the root of the GitHub Pages repository.
3. Deploy worker.js to the existing Cloudflare Worker named gael-tech-admin-v4.
4. Publish firebase.storage.rules in Firebase Console > Storage > Rules (if not already published).
5. Keep the existing FIREBASE_SERVICE_ACCOUNT Cloudflare secret and Firebase configuration unchanged.
6. After deployment, sign in as admin and refresh Overview. If an ancillary collection is unavailable, the page will show which data group failed. If users cannot be read, the message will identify the essential Firestore read failure.

IMPORTANT TEST LIMITATION:
Local checks passed for Worker syntax, inline JavaScript syntax, ZIP integrity, API authentication guards and CORS. These tests do not connect to your production Firebase project. Live Firestore reads, Firebase Storage uploads, Cloudflare deployment, payment approval and full browser/mobile end-to-end flows must be verified on the deployed site.


V23.10.2 FREE STORAGE CHANGE: New registration payment screenshots are compressed in the browser and stored in the existing Firestore registrationPayments document through the authenticated Worker. Firebase Cloud Storage / Blaze billing is not required for this registration screenshot flow. Deploy payment.html, admin.html, index.html, and worker.js. See UPDATE-NOTES-v23.10.2-FREE-STORAGE.txt.
