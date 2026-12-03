# Universal Website Experience — integration guide

This layer separates reusable account, profile, messaging, notification and AI capabilities from UniTrade's marketplace-specific business rules. It is currently integrated with vanilla JavaScript, Firebase Authentication, Firestore, Supabase Storage and Google Gemini. The service boundaries are designed to be reusable, but changing providers requires writing and testing the matching adapter.

## Files

| File | Responsibility |
|---|---|
| `universal-config.js` | Feature flags, profile schema, permissions and limits |
| `universal-experience.js` | Domain-neutral service APIs and adapter registry |
| `universal-hub.js` / `.css` | Profile editor, account centre, preferences, activity, notifications and AI Wish |
| `universal-chat.js` / `.css` | Direct/group chat, group management and private staged attachments |
| `gemini-widget.js` / `.css` | Floating Q&A assistant and account-scoped chat history |
| `storage-service.js` | Supabase public/private storage adapter |
| `api/` | Authenticated server routes for group management, file access and AI action parsing |

## Configuration

`window.UniTradeExperienceConfig` is created from defaults and can be overridden by defining `window.UNIVERSAL_EXPERIENCE_CONFIG` before loading `universal-config.js`.

Current feature defaults:

| Feature | State | Boundary |
|---|---|---|
| Profile and profile privacy | Enabled | Private fields remain in `/users/{uid}`; directory reads are campus-scoped |
| Direct messaging | Enabled | Two-person Firestore conversations |
| Group messaging | Enabled | 3–20 members; server-side membership management |
| Attachments | Enabled | Up to 5 per message, 15 MB each; private Supabase bucket |
| AI chatbot and history | Enabled | Google Gemini proxy; account history saved for signed-in users |
| AI actions / AI Wish | Enabled | Four allow-listed actions; explicit confirmation |
| Notifications | Enabled | In-app Firestore notifications and account list/read controls |
| Settings | Enabled | Appearance, communication, privacy and accessibility preferences |
| Activity history | Enabled | Private metadata timeline; does not store message bodies |
| User connections | Disabled | Connection-request workflow is not implemented |
| Admin panel | Disabled | Role-managed moderation console is not implemented |

## Service APIs

After Firebase and the universal scripts have loaded, use `window.UniversalExperience`:

```js
const UX = window.UniversalExperience;

// Profile: read/update only the signed-in user's allowed private fields.
const myProfile = await UX.ProfileService.getPrivate();
await UX.ProfileService.updatePrivate({ bio: 'A short introduction.' });

// Preferences: persistent, owner-scoped settings sections.
await UX.SettingsService.save('appearance', { mode: 'dark', layout: 'comfortable' });

// Activity: metadata only; message content and private identifiers are not accepted.
await UX.ActivityService.record('profile.updated', 'Updated profile', 'profile');

// Notifications.
const inbox = await UX.NotificationService.list(30);

// Group actions use an authenticated server endpoint.
const group = await UX.GroupService.request({ action: 'create', name: 'Campus Exchange', memberUids: ['uid1','uid2'] });

// Allow-listed AI action registry; actions require validation and permission checks.
const actionDefinitions = UX.ActionService.list();
```

## Profile and privacy boundary

`profileVisibility` accepts `campus`, `public` and `private`. In this UniTrade deployment the Firestore `/publicProfiles` rule allows reads only for verified users with the same `collegeKey`, and it excludes `private` profiles. Thus `public` currently means visible in the verified campus directory, not anonymous worldwide access. Email, phone and student ID are not placed in public directory documents.

The `username` field is an optional display label only; this build does not reserve globally unique handles. Profile share links still require a signed-in, verified same-campus viewer.

## Chat and storage boundary

Direct chat uses deterministic pair IDs. Group chat is created and membership-managed by `/api/group-chat`, which verifies Firebase identity, verified email, and same-campus completed profiles. Message reads are limited to conversation members by Firestore rules. Chat uploads and downloads go through `/api/chat-upload-sign` and `/api/chat-file`, each of which checks membership. Use a private `unitrade-private` Supabase bucket.

The current chat UI includes text, edit/delete for a sender's own message, read indicators, group details and administrator operations, and staged file selection. It does not yet implement typing indicators, reactions, reply/forward, pin/archive/mute, block/report, invite links or message-content search.

## Notification and settings boundary

Notification preferences for in-app, direct chat, group chat, previews and sound can be saved. The current sender honors the in-app/direct/group toggles for new chat notifications. Email and push delivery, scheduled quiet hours and browser push registration are not implemented; the UI labels these limits rather than claiming they work.

## AI boundary

The floating chatbot is for Q&A and cannot read private live marketplace records through this integration. Signed-in users can save a limited number of recent conversations in private Firestore subcollections. AI Wish uses `/api/gemini-action` to parse requests into a fixed set of proposals; it does not execute arbitrary code or queries. The client then asks the user to confirm and calls the corresponding registered action.

## Adapting to another website

1. Inspect the host authentication, database, storage, navigation and CSS tokens.
2. Keep the host's identity model; do not create a parallel user account database.
3. Supply the host's `app`, `adapters`, `profile`, `navigation`, `permissions`, `theme`, `storage` and `limits` configuration before loading the config module.
4. Implement provider adapters for auth, data, realtime, storage and AI. Merely changing adapter strings does not change the implementation.
5. Enable only the modules that the host can support with backend rules and endpoints.
6. Map the host's existing routes and design tokens; avoid importing UniTrade-specific marketplace services.
7. Add and deploy authorization rules for every new private record and test with multiple roles/accounts.

## Future modules

User connections, admin/moderation, full multi-provider adapters, full data deletion, session management and additional messaging operations are intentionally outside the current enabled scope.
