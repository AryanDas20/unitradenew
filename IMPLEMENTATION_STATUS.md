# UniTrade — implementation status and deployment boundary

**Product:** UniTrade — Trade Smarter. Reuse Better. Live Campus-Ready.  
**Team:** Phoenix Coders  
**Frontend:** HTML, CSS and vanilla JavaScript  
**Hosting/API:** Vercel  
**Identity and database:** Firebase Authentication + Cloud Firestore  
**Storage:** Supabase Storage  
**AI provider:** Google Gemini (direct API)

This report describes the source included in this archive. “Implemented” means code is present; it does not mean the relevant Firebase/Supabase/Google Gemini projects have been configured, rules deployed or end-to-end tested in production.

## 1. Repository map

| Path | Responsibility |
|---|---|
| `index.html`, `style.css`, `script.js` | Existing UniTrade marketplace, service workspaces, routes and product UI |
| `social.js`, `social.css` | Existing campus profile setup, older direct-message entry points and notification listeners |
| `firebase-config.js` | Firebase Web SDK initialization for Auth and Firestore |
| `firestore.rules`, `firestore.indexes.json` | Firestore authorization and query indexes |
| `supabase-config.js`, `storage-service.js` | Browser Supabase config and public/private storage adapter |
| `api/_lib/storage-auth.js` | Firebase Admin token verification and privileged Supabase client |
| `api/storage-sign.js`, `api/storage-delete.js` | Signed public media upload and authenticated object deletion |
| `api/chat-upload-sign.js`, `api/chat-file.js` | Membership-checked signed chat-file upload/download APIs |
| `api/group-chat.js` | Verified same-campus group creation and member/admin operations |
| `api/gemini-chat.js`, `api/gemini-action.js` | Google Gemini Q&A proxy and restricted AI action proposal parser |
| `universal-config.js` | Central module flags, profile schema, adapter names and limits |
| `universal-experience.js` | Reusable profile, settings, activity, notification, AI history, action and group services |
| `universal-hub.js`, `universal-hub.css` | Account centre, profile editor, preferences, activity, notifications, security and AI Wish |
| `universal-chat.js`, `universal-chat.css` | Full-screen direct/group chat and staged private attachments |
| `gemini-widget.js`, `gemini-widget.css` | Floating Q&A chatbot and account-scoped AI history |
| `scripts/validate-source.js` | Repeatable static source/JSON validation (`npm run check`) |

## 2. Existing UniTrade functionality preserved

The original marketplace routes and service workspaces remain in the project. This update adds separate account/chat modules and does not migrate the frontend to React/Vite. Existing listing, request, barter, Lost & Found, Vault metadata, safety report, Starter Kit and service UI code remains present. Some of those marketplace service workflows still have their own implementation limits; they are not converted into a new universal business engine by this update.

## 3. New features present in this source

### Profile and account centre

- Account hub with profile completion, personal and professional editor, optional username display label, avatar and cover-image upload, profile sharing and account shortcuts.
- Profile visibility (`campus`, `public`, `private`) and last-seen preference.
- Email, phone and student registration identifiers are not published in public directory documents.
- Profile privacy reads are enforced by Firestore rules at the same-campus verified-user level. Despite the `public` label, profiles are not anonymously visible from the open internet in this deployment.
- Account preferences saved to private Firestore documents: appearance, layout, reduced motion, accessibility, in-app notification and chat preferences, and profile privacy.

### Direct and group messaging

- Separate full-screen chat workspace, responsive list/chat layout and campus member search.
- Direct messages and group creation (3–20 participants) with same-campus and verified-profile checks.
- Group name/description updates, admin add/remove member operations and leave-group support through an authenticated server API.
- Real-time Firestore message listeners, sender-owned message edit/delete rules and read indicators.
- Up to five staged attachments per message; allowlisted MIME types; each file is limited to 15 MB.
- Chat files stored in the private Supabase bucket. Upload and read URL APIs re-check conversation membership; signed read URLs expire after 60 seconds.
- In-app chat notifications omit message content and respect the saved in-app/direct/group notification toggles.

### AI and account activity

- Floating Google Gemini Q&A chatbot, separate from AI Wish.
- Owner-scoped Firestore AI conversation history for signed-in users, including message list, open, delete and clear operations. Guest transcripts are not saved to an account.
- AI Wish proposes only four predefined actions: update bio, update name, change profile visibility, change theme. Each request needs an explicit confirmation and runs through a registered client action with validation/permission checks.
- Private account activity metadata and notification centre list/read/delete controls.
- Password update with Firebase reauthentication; verify-before-update email workflow; current-device sign-out; limited account JSON export.

## 4. Feature flags

`universal-config.js` currently enables profile, privacy, direct messaging, group messaging, attachments, AI chatbot, AI actions, AI history, notifications, settings and activity history. User connections and admin panel are disabled. Feature flags do not automatically create backend support for an adapter or capability that has not been implemented.

## 5. Required deployment setup

1. Verify `firebase-config.js` and `supabase-config.js` refer to the projects you intend to use.
2. Enable Email/Password and Google in Firebase Authentication and configure Authorized Domains.
3. Create Firestore and deploy `firestore.rules` and `firestore.indexes.json`.
4. Create Supabase bucket `unitrade-media` (public, listing/profile media, 5 MB suggestion) and `unitrade-private` (private, chat attachments, 15 MB suggestion).
5. Configure Vercel variables: `FIREBASE_SERVICE_ACCOUNT`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`, `SUPABASE_PRIVATE_BUCKET`, `GEMINI_API_KEY`, and optional `GEMINI_MODEL` (defaults to `gemini-3.8-flash`).
6. Redeploy Vercel and test with at least two verified same-campus test users.

See `README.md`, `SUPABASE_STORAGE_SETUP.md` and `GEMINI_SETUP.md` for setup instructions. The `.env.example` file contains blank placeholders only.

## 6. Explicitly incomplete / not production-ready

The attached master prompt describes a broader universal product than the current source implements. The following should not be represented as finished:

- **Connections:** friend/connection requests, accept/reject, contact lists and connection removal are not implemented.
- **Admin:** no role-managed admin/moderation console, report moderation queue, announcement manager or admin analytics.
- **Advanced chat:** no typing indicator/online presence, reply/forward, message reactions, pin, archive, mute, mark-unread control, message-content search, block/unblock, report workflow, invite links, group avatar/gallery, group announcements or pinned group messages.
- **Notifications:** email and push delivery, mention/reply/request notifications, scheduled quiet hours, browser push registration and notification sound playback are not fully implemented. The current notification preferences mainly control in-app chat notification writes.
- **Security/account lifecycle:** no MFA enrollment, active session dashboard, all-device sign-out/revocation UI, full account deletion/retention cleanup, or suspicious-login alert pipeline.
- **Profile:** username is a display label, not a globally unique handle. Profile visibility currently operates inside the verified campus directory; no anonymous global public profile page or contact-permission enforcement is supplied.
- **AI:** Q&A is not connected to private live marketplace data. AI Wish supports only four approved profile/settings actions. The public chatbot endpoint needs durable rate limiting/abuse monitoring before wide production release.
- **Storage:** no configurable multi-provider runtime adapter is implemented; the current storage provider is Supabase. Chat attachment type/size validation checks declared MIME and metadata; production systems should add server-side content-signature scanning/virus scanning.
- **Testing:** there is no verified end-to-end browser run against the live Firebase, Supabase or Google Gemini projects in this archive. Firestore rules have not been compiled/deployed by the Firebase CLI as part of this local validation. Manual two-account and mobile tests remain required.
- **Marketplace modules:** the existing Vault currently stores resource metadata rather than providing the complete secure file entitlement flow; paid access, institutional verification, trusted server-side impact accounting and complete rental/vacation operations need additional backend workflows.

## 7. Validation report

Run:

```bash
npm run check
```

This checks JavaScript syntax across project source files, parses the JSON configuration/index files and verifies that the new modules are wired into `index.html` and the expected feature flags are enabled. It does **not** prove Firestore Rules correctness, provider credentials, live API connectivity or browser behaviour. The exact local validation outcome is recorded in `UNIVERSAL_EXPERIENCE_TEST_REPORT.md`.

## 8. Security reminders

- Never commit Firebase Admin service-account JSON, Supabase service-role keys or Google Gemini API keys.
- Keep `unitrade-private` private and do not permit anonymous reads.
- Do not replace Firestore rules with public read/write rules to silence permission errors.
- Self-reported college details plus verified email are not proof of enrolment; an institution-controlled verification process is still required for stronger campus trust.
