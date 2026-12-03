# UniTrade

**Trade Smarter. Reuse Better. Live Campus-Ready.**

UniTrade is a campus-first circular marketplace by Phoenix Coders. This updated source keeps the original marketplace and service workflows and adds a reusable account/profile hub, a separate real-time chat workspace, private chat attachments, an Agent37 Q&A assistant, an allow-listed AI Wish action flow, account preferences and activity history.

## Navigation and responsive UI

The primary navbar keeps Home, Marketplace, Looking For and Community visible. The **More** control expands the remaining UniTrade pages and tools, while mobile uses a single expandable navigation panel. Messages is exposed through one navbar button only; the separate floating chat launcher and duplicate account-hub shortcut are intentionally removed. The navbar and chat workspace include mobile sizing and safe-area adjustments.

## Technology

- Frontend: HTML, CSS and vanilla JavaScript (no React/Vite migration).
- Identity: Firebase Authentication (email/password and Google providers are expected to be enabled in the Firebase Console).
- Database and real-time messaging: Cloud Firestore.
- File storage: Supabase Storage. The public bucket stores listing/profile media; a separate private bucket stores chat attachments.
- Hosting/API: Vercel serverless functions under `api/`.
- AI: Agent37 through server-side API routes. The browser never receives the Agent37 API key.

The Firebase Web App and Supabase browser configuration files currently contain client-side project configuration. Verify that they point to the Firebase and Supabase projects you intend to use before deployment. Client configuration is not a substitute for Firestore rules or server-side secrets.

## Quick setup

1. Use this directory as the Vercel project root (it contains `index.html`, `vercel.json` and `api/`).
2. Confirm `firebase-config.js` points to the intended Firebase project. In Firebase Console, enable Email/Password and Google sign-in, create Firestore, and add your Vercel hostname plus local development hostnames to Authorized Domains.
3. Select the same Firebase project for the CLI, then deploy the included Firestore rules and indexes:

   ```bash
   npm install
   npm run check
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes
   ```

4. Confirm `supabase-config.js` points to the intended Supabase project. Create these Storage buckets:
   - `unitrade-media` — **public**, for marketplace photos and profile images; use a 5 MB object limit.
   - `unitrade-private` — **private**, for chat attachments; use a 15 MB object limit.
5. Configure the Vercel server environment variables below. The full list and setup notes are in `SUPABASE_STORAGE_SETUP.md` and `AGENT37_SETUP.md`.
6. Deploy to Vercel and test the flows with at least two verified test accounts belonging to the same campus.

## Vercel environment variables

| Variable | Purpose |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | Firebase Admin service-account JSON, server only |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role/secret key, server only |
| `SUPABASE_BUCKET` | Public media bucket; defaults to `unitrade-media` |
| `SUPABASE_PRIVATE_BUCKET` | Private chat bucket; defaults to `unitrade-private` |
| `AGENT37_API_KEY` | Agent37 API key, server only |
| `AGENT37_INSTANCE_ID` | Agent37 instance ID, or use `AGENT37_INSTANCE_URL` |
| `AGENT37_INSTANCE_URL` | Optional HTTPS Agent37 instance origin when not using the ID |
| `UNIVERSAL_APP_NAME` | Optional site name for the reusable Q&A assistant |
| `UNIVERSAL_APP_CONTEXT` | Optional site feature/context description for the Q&A assistant |
| `AGENT37_SYSTEM_INSTRUCTIONS` | Optional server-side custom Q&A instructions |

A blank template is included in `.env.example`. Never commit the real service-account JSON, Supabase service-role key, or Agent37 API key. Do not move them into browser JavaScript.

## Added account and communication capabilities

- Profile/account hub: personal and professional fields, avatar and banner upload, optional username label, profile completion, profile share link, and privacy preferences.
- Profile privacy: email, phone and student ID remain private; directory reads are limited by Firestore rules to verified users in the same campus. The current `public` visibility value still means discoverable to verified same-campus members, not anonymously public on the internet.
- Messaging workspace: direct and group conversations, live Firestore message updates, group create/edit/add/remove/leave operations, basic read indicators, staged attachment selection and private attachment download links.
- Chat files: up to five files per message, 15 MB each, from an explicit MIME allowlist. Attachments are uploaded only after the user presses Send.
- UniTrade AI: Agent37 Q&A assistant with saved account-scoped conversation history for signed-in users. Guest sessions retain only a session reference locally and are not stored as account history.
- AI Wish: a separate natural-language action interpreter. It can propose only four allow-listed actions (update name, bio, profile visibility or appearance); the user must confirm before the registered local function executes.
- Account controls: light/dark/system theme, layout, reduced motion, accessibility preferences, notification preferences, password update, verify-before-update email change, sign-out and a limited account JSON export.
- Activity and notifications: private activity metadata, account notification list and read/delete operations. New chat notifications intentionally avoid private message contents.

## Reusable integration files

- `universal-config.js` — central feature flags, profile schema, provider and limit configuration.
- `universal-experience.js` — Profile, Settings, Activity, Notification, AI Conversation, Action, Group and Adapter Registry services.
- `universal-hub.js` / `universal-hub.css` — account centre and AI Wish UI.
- `universal-chat.js` / `universal-chat.css` — direct/group messaging workspace.
- `agent37-widget.js` / `agent37-widget.css` — floating Q&A chatbot and saved conversation history.
- `storage-service.js` — Supabase storage adapter using Firebase identity.
- `api/` — authenticated storage, group management and AI action endpoints.

The services are currently adapted to this application's Firebase/Firestore/Supabase/Agent37 providers. Adapter registration is a foundation for portability; switching a host to Supabase Auth, PostgreSQL, S3, Socket.IO or another AI provider requires implementing and testing the corresponding adapter rather than flipping a config string alone.

## Not represented as complete

This update does not claim every item in the attached master prompt is production-complete. Optional user connections and an admin/moderation console remain disabled. The current chat implementation does not include typing presence, reactions, reply/forward, pin/archive/mute, block/report, invite links, group media gallery or message-content search. Email/push notifications, MFA, all-device session revocation, complete account deletion/retention, fully public profile access, server-side rate limiting for the public Q&A proxy, and payment/Vault workflows require additional backend work. See `IMPLEMENTATION_STATUS.md` for the precise boundary.

## Documentation

- `IMPLEMENTATION_STATUS.md` — implementation map and remaining work.
- `UNIVERSAL_EXPERIENCE_INTEGRATION.md` — service APIs, flags and reuse boundaries.
- `SUPABASE_STORAGE_SETUP.md` — bucket configuration and private attachment security.
- `AGENT37_SETUP.md` — Agent37 Q&A and AI Wish configuration.
- `UNIVERSAL_EXPERIENCE_TEST_REPORT.md` — reproducible checks and what has not been live-tested.
- `UniTrade-Complete-Website-Guide.pdf` — original product handbook; this PDF has not been regenerated for the new account/chat modules.
