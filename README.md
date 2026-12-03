# UniTrade

**Trade Smarter. Reuse Better. Live Campus-Ready.**

UniTrade is a campus-first circular marketplace by Phoenix Coders (Aryan Das and Chandan Singh). The project is built with HTML, CSS and vanilla JavaScript and keeps UniTrade-specific marketplace workflows separate from reusable account, profile, communication and infrastructure code.

## Quick start

1. Open this folder as the Vercel project root.
2. Configure the Firebase Web App values in `firebase-config.js`.
3. Enable Email/Password and Google Authentication, and create Firestore. Firebase is used for identity and database records only.
4. Deploy Firestore rules and indexes:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes
   ```

5. Create a Supabase project and a **public** bucket named `unitrade-media` for public marketplace photos. Configure `supabase-config.js` with the project URL and anon/publishable key.
6. Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`, and `FIREBASE_SERVICE_ACCOUNT` as Vercel environment variables. The service-role key and Firebase service-account JSON must never be committed.
7. Add `AGENT37_API_KEY` and `AGENT37_INSTANCE_ID` (or `AGENT37_INSTANCE_URL`) as Vercel environment variables for the floating AI assistant.
8. Deploy on Vercel, then test with separate accounts from the same campus.

## Documentation

- `IMPLEMENTATION_STATUS.md` - source audit, exact setup steps, implemented features and remaining work.
- `SUPABASE_STORAGE_SETUP.md` - detailed Firebase + Supabase + Vercel setup, security notes and troubleshooting.
- `UniTrade-Complete-Website-Guide.pdf` - product handbook and workflow guide.
- `AGENT37_SETUP.md` - Agent37 configuration and API contract.

## Important

The uploaded source did not contain a real Firebase project configuration. `firebase-config.js` therefore contains safe placeholders and cloud features remain disabled until you configure your own Firebase Web App. Do not add Firebase Admin service-account keys, Supabase service-role keys or AI provider secrets to public frontend files.

The source update adds Firebase-backed flows for listings, requests, barter, Lost & Found, private safety reports and two-person text chat, plus Supabase Storage listing photos. Firebase Storage is not used. It does **not** make every requested service production-complete. Group chat, staged message attachments, the full Digital Vault file workflow, complete rental/storage operations, the admin moderation console, trusted Karma/impact ledgers and the universal AI action executor remain future implementation work. See `IMPLEMENTATION_STATUS.md` for the full boundary.

## Universal Website Experience foundation

This UniTrade build now includes a configurable, domain-neutral service foundation in `universal-config.js` and `universal-experience.js`. It exposes owner-scoped profile access, persistent account preferences, private activity metadata, and notification helpers through `window.UniversalExperience`. The modules use the existing Firebase Auth + Firestore adapters and leave Supabase as the file-storage provider.

See `UNIVERSAL_EXPERIENCE_INTEGRATION.md` for enabled modules, disabled/incomplete modules, security boundaries, and the staged implementation plan. This is a foundation, not a claim that every feature in the universal master specification (notably group chat, attachment messaging, AI actions, admin, and account deletion) is already production-complete.
