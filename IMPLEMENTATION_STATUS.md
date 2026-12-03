# UniTrade — Source Audit, Configuration and Implementation Status

**Product:** UniTrade — Trade Smarter. Reuse Better. Live Campus-Ready.  
**Team:** Phoenix Coders  
**Developers:** Aryan Das and Chandan Singh  
**Frontend:** HTML, CSS and vanilla JavaScript  
**Hosting:** Vercel  
**Cloud data:** Firebase Authentication and Cloud Firestore  
**Current file-storage adapter:** Firebase Storage  
**AI chat integration:** Agent37 through `/api/agent37-chat`

This document describes the code in this repository. It distinguishes code that is present from integrations that still need project credentials, backend configuration or additional implementation. A successful JavaScript syntax check is not proof that a live Firebase or Agent37 workflow has been deployed and tested.

## 1. Repository architecture

- `index.html` — application shell, page sections, forms and modal markup.
- `style.css`, `social.css`, `agent37-widget.css` — product and module styling.
- `script.js` — marketplace navigation, listing/request workflows, service workspaces and local UI state.
- `social.js` — campus profile setup, student discovery, direct conversations and notification listeners.
- `firebase-config.js` — one Firebase Web SDK bootstrap shared by the modules.
- `storage-service.js` — storage adapter API used for listing image uploads and deletion.
- `firestore.rules`, `firestore.indexes.json` — Firestore authorization and query indexes.
- `storage.rules` — Firebase Storage upload/read/delete policies.
- `api/agent37-chat.js` — server-side Agent37 proxy; private Agent37 credentials are read from Vercel environment variables.
- `agent37-widget.js`, `agent37-widget.css` — floating AI chat interface.
- `diagnostics.js` — runtime diagnostics and loader fallback.
- `firebase.json` — Firebase CLI deployment mapping for rules and indexes.

The application remains vanilla JavaScript. No React, Next.js or Vite migration is required.

## 2. Changes included in this source update

1. Removed the sample Firebase project configuration and replaced it with clearly marked Web App placeholders. Firebase now fails closed instead of initializing against `example-fb860`.
2. Centralized Firebase Auth, Firestore and Storage initialization in `firebase-config.js`.
3. Added a small Firebase Storage adapter for listing photographs, including MIME type and size checks, upload progress, download URL/path metadata and deletion.
4. Added optional listing photo selection and pre-publish previews (maximum four JPG, PNG or WebP images, 5 MB each).
5. Listing documents can store image URL/path metadata. Failed listing creation attempts clean up already-uploaded image objects where possible.
6. Listing deletion now attempts to delete associated image files after the Firestore listing document has been deleted.
7. Account-local browser state is now namespaced by Firebase UID (and separately by guest). This prevents one account on a shared browser from automatically reading another account's cached local preferences and state. Older unscoped local records are not automatically assigned to an account because their ownership cannot be established safely.
8. Public Firestore discovery queries are restricted to the active user's campus key. Public Digital Vault discovery is restricted to free resources.
9. Cloud refresh now loads same-campus listings, requests, Lost & Found reports, free Vault resource metadata, and trade offers addressed to or sent by the signed-in user.
10. Barter offers are written to Firestore and include accept, decline and cancel operations. Notifications are attempted separately so a notification failure does not falsely report that the trade itself failed.
11. Lost & Found reports and Safety Centre reports are saved to Firestore under the submitter's ownership.
12. Looking For responses can open the existing direct-message workflow when a request has a valid owner UID.
13. Direct-message notification previews no longer include the private message text.
14. Firestore rules add same-campus access checks and ownership checks for the implemented listings, requests, Lost & Found, free Vault metadata, trade offers, private reports and two-person direct chat.
15. Added composite query indexes for the campus discovery queries.

## 3. Firebase setup

### A. Create or select a Firebase project

1. Open the Firebase Console and create/select the project intended for UniTrade.
2. Register a Web App in **Project settings → General → Your apps**.
3. Copy the Web App configuration values.
4. In `firebase-config.js`, replace:
   - `REPLACE_WITH_FIREBASE_WEB_API_KEY`
   - `REPLACE_WITH_PROJECT_ID`
   - `REPLACE_WITH_STORAGE_BUCKET`
   - `REPLACE_WITH_MESSAGING_SENDER_ID`
   - `REPLACE_WITH_FIREBASE_APP_ID`
5. Keep this file limited to Firebase Web App configuration. Never paste a service-account JSON, Admin SDK credential or private API key into browser JavaScript.

Firebase Web API configuration is client-side configuration; access is protected by Firebase Auth, Firestore rules, Storage rules and authorized domains. The values must still belong to the intended project.

### B. Enable Authentication

In **Authentication → Sign-in method**, enable:
- Email/Password
- Google

Add the deployed Vercel hostname and any local development hostname under **Authentication → Settings → Authorized domains**.

Email verification is required by the campus marketplace, posting, trade and direct-message rules. A verified email plus a completed profile is not the same as independent verification of a student's university identity. A real campus verification process (for example, institution-admin approval or an approved university identity integration) is still needed before describing accounts as institution-verified.

### C. Create Firestore

1. Create the Cloud Firestore database.
2. Deploy the included rules and indexes from the project root:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules,firestore:indexes
```

3. Confirm that the selected Firebase project is the same project whose Web App configuration is in `firebase-config.js`.

Do not replace the rules with public read/write rules to make permission errors disappear.

### D. Enable Firebase Storage

1. Enable Firebase Storage for the same Firebase project.
2. Confirm `storageBucket` in `firebase-config.js` matches the bucket shown in Firebase.
3. Deploy the included storage rules:

```bash
firebase deploy --only storage
```

The current adapter uses Firebase Storage to remain compatible with the existing repository and included Firebase Storage rules. A Supabase Storage adapter is not configured in this repository because no Supabase project URL, bucket, policy or trusted upload endpoint was supplied. Add and select a Supabase adapter only after those project-specific settings and access policies exist; never expose a Supabase service-role key in the browser.

## 4. Vercel and Agent37 setup

1. Import the GitHub repository into Vercel, or connect the existing Vercel project to the updated repository.
2. Keep the project root at the directory containing `index.html`, `vercel.json` and `api/`.
3. Add the following Environment Variables in Vercel:
   - `AGENT37_API_KEY`
   - `AGENT37_INSTANCE_ID` **or** `AGENT37_INSTANCE_URL`
4. Redeploy after adding or changing environment variables.
5. Test `POST /api/agent37-chat` from the site using the floating UniTrade AI widget.

The Agent37 API key is accessed only by the server-side API function. Do not add it to `agent37-widget.js`, `index.html`, `firebase-config.js` or any other public asset.

## 5. What is implemented versus not yet production-complete

### Present in the repository

- Campus marketplace interface and listing creation/browsing.
- Email/password and Google Firebase Auth flows.
- Email-verification checks for cloud publishing and direct messaging.
- Campus profile setup and public campus profile discovery.
- Two-person direct chat with real-time Firestore listeners, text messages, edit/delete for sender messages and basic notifications.
- Notification listener and unread count for chat notifications.
- Looking For request creation and same-campus discovery.
- Barter offer create/respond/cancel records in Firestore.
- Fair Price estimator (heuristic estimate, not a guaranteed market value).
- Lost & Found report creation and keyword/context similarity ranking.
- Free Digital Vault resource metadata (not file hosting).
- Safety report submission (private reports, no public moderation data).
- Listing image upload adapter using Firebase Storage.
- Agent37 chatbot proxy and floating chat interface.

### Still needs implementation or live configuration

- Actual Firebase project values, enabled Auth providers, database, Storage bucket, authorized domains and deployed rules/indexes. Storage can remain disabled while Auth/Firestore are configured, but image uploads require the real bucket.
- End-to-end browser tests against the user's Firebase project and multiple real test accounts.
- Server-enforced campus/college identity verification. The current signup fields are self-reported; email verification alone does not prove university enrolment.
- Full universal profile engine: configurable tab schemas, banner uploader, privacy controls enforced at all read surfaces, image crop/preview/save workflow and public profile sharing.
- Group messaging, group administration, message reactions, pinning, typing and online presence, read receipts, archive/mute, in-chat search and complete message requests.
- Staged chat attachment picker, secure attachment upload/download and media gallery.
- Universal AI action assistant with registered permission-checked actions, confirmations and auditable execution. Current Agent37 endpoint is a chatbot and must not be treated as an action executor.
- Persistent cross-device settings and notification preference delivery channels (email/push/quiet hours).
- Full activity timeline, data export and account deletion lifecycle.
- User connections/friend requests and a complete role-managed admin moderation interface.
- Digital Vault file upload, preview and secure download. The current Vault workflow stores metadata only; paid access is intentionally blocked because no payment/entitlement integration exists.
- Full Firestore-backed rental agreements/return reminders, Vacation Hold provider/request/handover workflow, and Starter Kit publishing/availability. Current UI portions are planning or local-state features and must not be described as fully cloud-synchronized.
- Trusted, server-calculated Campus Karma and impact metrics. Browser-local counters/heuristics are not independently verified records.
- Server-side API authentication and durable rate limiting for the public Agent37 proxy.
- Automated browser, rules-emulator, responsive-device and performance testing.

## 6. Validation performed for this update

The following static checks should be rerun after future changes:

```bash
node --check script.js
node --check social.js
node --check firebase-config.js
node --check storage-service.js
node --check agent37-widget.js
node --check diagnostics.js
node --check api/agent37-chat.js
```

Also validate `firebase.json` and `firestore.indexes.json` as JSON. The Firebase CLI rules deployment and browser-level integration tests require access to the actual Firebase project and are not represented as completed by static checks.

## 7. Storage and account-data compatibility note

The updated application reads account-scoped local keys. Existing local records created by older versions are left untouched under their old unscoped keys; they are not copied into a Firebase UID because the app cannot reliably prove which account owns that old browser data. If an account needs those records, review and deliberately migrate them after confirming ownership.

## 8. Product architecture boundary

UniTrade-specific services remain separate from reusable experience infrastructure. Marketplace operations can open a direct chat, and campus workflows can emit notifications, but the profile, chat, settings, storage and AI infrastructure should not embed marketplace categories or listing rules into their core APIs.
