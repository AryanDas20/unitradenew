# UniTrade

**Trade Smarter. Reuse Better. Live Campus-Ready.**

UniTrade is a campus-first circular marketplace by Phoenix Coders (Aryan Das and Chandan Singh). The project is built with HTML, CSS and vanilla JavaScript and keeps UniTrade-specific marketplace workflows separate from reusable account, profile, communication and infrastructure code.

## Quick start

1. Open this folder as the Vercel project root.
2. Configure the Firebase Web App values in `firebase-config.js`.
3. Enable Email/Password and Google Authentication, create Firestore, and (for listing photographs) enable Firebase Storage with the correct `storageBucket` value.
4. Deploy database rules, indexes and Storage rules:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```

5. Add `AGENT37_API_KEY` and `AGENT37_INSTANCE_ID` (or `AGENT37_INSTANCE_URL`) as Vercel environment variables for the floating AI assistant.
6. Deploy on Vercel, then test with separate accounts from the same campus.

## Documentation

- `IMPLEMENTATION_STATUS.md` - source audit, exact setup steps, implemented features and remaining work.
- `UniTrade-Complete-Website-Guide.pdf` - product handbook and workflow guide.
- `AGENT37_SETUP.md` - Agent37 configuration and API contract.

## Important

The uploaded source did not contain a real Firebase project configuration. `firebase-config.js` therefore contains safe placeholders and cloud features remain disabled until you configure your own Firebase Web App. Do not add Firebase Admin service-account keys, Supabase service-role keys or AI provider secrets to public frontend files.

The source update adds Firebase-backed flows for listings, requests, barter, Lost & Found, private safety reports and two-person text chat, plus optional Firebase Storage listing photos. It does **not** make every requested service production-complete. Group chat, staged message attachments, the full Digital Vault file workflow, complete rental/storage operations, the admin moderation console, trusted Karma/impact ledgers and the universal AI action executor remain future implementation work. See `IMPLEMENTATION_STATUS.md` for the full boundary.
