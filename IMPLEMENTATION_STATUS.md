# UniTrade — Source Audit, Configuration and Implementation Status

**Product:** UniTrade — Trade Smarter. Reuse Better. Live Campus-Ready.  
**Team:** Phoenix Coders  
**Developers:** Aryan Das and Chandan Singh  
**Frontend:** HTML, CSS and vanilla JavaScript  
**Hosting:** Vercel  
**Cloud data:** Firebase Authentication and Cloud Firestore  
**Current file-storage adapter:** Supabase Storage (Firebase Auth verifies users; Firebase Storage is not used)  
**AI chat integration:** Agent37 through `/api/agent37-chat`

This document describes the code in this repository. It distinguishes code that is present from integrations that still need project credentials, backend configuration or additional implementation. A successful JavaScript syntax check is not proof that a live Firebase or Agent37 workflow has been deployed and tested.

## 1. Repository architecture

- `index.html` — application shell, page sections, forms and modal markup.
- `style.css`, `social.css`, `agent37-widget.css` — product and module styling.
- `script.js` — marketplace navigation, listing/request workflows, service workspaces and local UI state.
- `social.js` — campus profile setup, student discovery, direct conversations and notification listeners.
- `firebase-config.js` — Firebase Web SDK bootstrap for Authentication and Firestore only.
- `supabase-config.js` — public Supabase project URL, anon/publishable key and bucket name.
- `storage-service.js` — Supabase upload adapter; obtains short-lived signed upload permissions from the server.
- `api/storage-sign.js`, `api/storage-delete.js` — authenticated server-side Supabase upload-signing and deletion endpoints.
- `api/_lib/storage-auth.js` — verifies Firebase ID tokens and initializes privileged server SDKs.
- `firestore.rules`, `firestore.indexes.json` — Firestore authorization and query indexes.
- `api/agent37-chat.js` — server-side Agent37 proxy; private Agent37 credentials are read from Vercel environment variables.
- `agent37-widget.js`, `agent37-widget.css` — floating AI chat interface.
- `diagnostics.js` — runtime diagnostics and loader fallback.
- `firebase.json` — Firebase CLI deployment mapping for rules and indexes.

The application remains vanilla JavaScript. No React, Next.js or Vite migration is required.

## 2. Changes included in this source update

1. Removed the sample Firebase project configuration and replaced it with clearly marked Web App placeholders. Firebase now fails closed instead of initializing against `example-fb860`.
2. Centralized Firebase Authentication and Firestore initialization in `firebase-config.js`; the Firebase Storage SDK is not loaded.
3. Replaced Firebase Storage with a Supabase Storage adapter for listing photographs. The browser receives a short-lived signed upload token only after a Vercel API verifies the current Firebase ID token.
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
   - `REPLACE_WITH_MESSAGING_SENDER_ID`
   - `REPLACE_WITH_FIREBASE_APP_ID`
5. Keep this file limited to Firebase Web App configuration. Never paste a service-account JSON, Admin SDK credential or private API key into browser JavaScript.

Firebase Web App configuration is public client configuration. Authentication and Firestore authorization are enforced by Firebase Auth and Firestore rules. These values must belong to the intended project.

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

### D. Configure Supabase Storage (file storage only)

1. Create a Supabase project at https://supabase.com/dashboard.
2. Open **Project Settings → API** and copy the Project URL and anon/publishable key. Put these public values in `supabase-config.js`:
   - `YOUR_SUPABASE_PROJECT_REF` → your project reference in the URL.
   - `YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY` → the anon/publishable key.
   - Keep the bucket name as `unitrade-media` unless you deliberately create a different bucket and update both `supabase-config.js` and Vercel's `SUPABASE_BUCKET`.
3. Open **Storage → New bucket**. Create a bucket named `unitrade-media`, set it to **Public** (marketplace listing photos are intended to be publicly viewable), and set the file size limit to **5 MB**. Do not put private documents or sensitive files in this public bucket.
4. Do not add a browser upload policy that allows arbitrary anonymous uploads. The Vercel API uses the server-only service-role key to create a short-lived signed upload token after verifying the user's Firebase ID token. The browser only receives that short-lived token.
5. In Vercel Environment Variables, add:
   - `SUPABASE_URL` — the same Supabase Project URL.
   - `SUPABASE_SERVICE_ROLE_KEY` — the Supabase service-role/secret key. Server only; never put this in `supabase-config.js`, HTML, GitHub or browser code.
   - `SUPABASE_BUCKET` — `unitrade-media`.
   - `FIREBASE_SERVICE_ACCOUNT` — the complete Firebase Admin service-account JSON as a single-line JSON value. Create it in Firebase Console → Project settings → Service accounts → Generate new private key. This is a highly sensitive server secret; never commit or share it.
6. The Firebase service account must belong to the same Firebase project as the public values in `firebase-config.js`, because the storage API verifies Firebase sign-in tokens.
7. Redeploy the Vercel project after adding all environment variables.

Firebase is not used for file storage. Firebase Authentication remains the identity provider, and Firestore remains the application database. Supabase is used only for file objects.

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
- Listing image upload adapter using Supabase Storage, with Firebase ID-token verification and short-lived signed uploads.
- Agent37 chatbot proxy and floating chat interface.

### Still needs implementation or live configuration

- Actual Firebase project values, enabled Auth providers, Firestore database, authorized domains and deployed Firestore rules/indexes. Actual Supabase URL, public anon/publishable key, bucket and Vercel server secrets must also be configured before image uploads work.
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
node --check supabase-config.js
node --check storage-service.js
node --check agent37-widget.js
node --check diagnostics.js
node --check api/agent37-chat.js
node --check api/storage-sign.js
node --check api/storage-delete.js
node --check api/_lib/storage-auth.js
```

Also validate `firebase.json` and `firestore.indexes.json` as JSON. The Firebase CLI rules deployment and browser-level integration tests require access to the actual Firebase project and are not represented as completed by static checks.

## 7. Storage and account-data compatibility note

The updated application reads account-scoped local keys. Existing local records created by older versions are left untouched under their old unscoped keys; they are not copied into a Firebase UID because the app cannot reliably prove which account owns that old browser data. If an account needs those records, review and deliberately migrate them after confirming ownership.

## 8. Product architecture boundary

UniTrade-specific services remain separate from reusable experience infrastructure. Marketplace operations can open a direct chat, and campus workflows can emit notifications, but the profile, chat, settings, storage and AI infrastructure should not embed marketplace categories or listing rules into their core APIs.


## 6. Universal Website Experience integration (new foundation)

The repository now includes `universal-config.js` and `universal-experience.js`, loaded after the existing UniTrade social module. This adds a domain-neutral configuration surface and owner-scoped Firestore service APIs for private profile reads/updates, persistent preferences, private activity metadata, and notification list/read operations. Existing UniTrade UI, brand, marketplace logic, Firebase Auth, Firestore and Supabase Storage adapters remain in place.

The Firestore `/users/{uid}` rule was corrected to match the actual `saveProfile()` payload: `updatedAt` is now allowed, and `id` is optional (if present, it must equal the authenticated UID). Private `/settings/{settingId}` and `/activity/{activityId}` subcollections have owner-only rules. This addresses the observed schema/rules mismatch, but the rules still must be published to the same Firebase project used by the deployed Vercel app.

### Current universal module status

- **Enabled foundation:** configurable feature flags; existing account/profile flow; direct two-person text chat; existing floating Agent37 chatbot; existing notification stream; persistent private preference and activity service APIs; Supabase image storage adapter.
- **Disabled / not yet complete:** group messaging, chat file attachments, AI action execution, user connections, admin console, push/email delivery, full profile banner/cropping/public-share experience, full activity UI/export, multi-provider adapters, complete account deletion/data export, and full session management. Feature flags remain false for these incomplete modules.
- **Security note:** privacy and role checks must be enforced in rules/server APIs for every new module. The new activity API intentionally avoids recording private message bodies or sensitive identifiers.

No live Firebase rules deployment, Vercel deployment, or end-to-end browser test is claimed by this source package.
