# Universal Website Experience — UniTrade Integration

## Product direction

UniTrade keeps its own campus marketplace identity and business logic. The Universal Website Experience is a configurable capability layer, not a HackVerse clone and not a forced redesign. The layer is designed to be portable to other products by changing configuration and adapters rather than copying UniTrade marketplace rules.

## Architecture in this build

- `universal-config.js`: central app identity, adapter selection, feature flags, profile field configuration, theme inheritance, and limits.
- `universal-experience.js`: domain-neutral browser service facade.
- `firebase-config.js`: Firebase Authentication + Firestore adapter (identity and application records).
- `storage-service.js`: Supabase Storage adapter (file objects only; upload signing/deletion are server-authorized through Vercel APIs).
- `social.js`: existing UniTrade campus profile discovery, two-person chat, and notification UI.
- `agent37-widget.js` + `/api/agent37-chat`: existing chatbot surface and server proxy.

The facade is exposed as `window.UniversalExperience`.

## Feature flags

The current defaults intentionally enable only features that have a meaningful implementation in this source tree:

| Feature | Default | Current state |
|---|---:|---|
| Profile | on | Existing campus profile flow + owner-scoped profile service |
| Direct messaging | on | Existing two-person text chat |
| Group messaging | off | Not implemented |
| Attachments | off | Listing image uploads only; chat attachments not implemented |
| AI chatbot | on | Existing Agent37 chatbot |
| AI actions | off | No registered action executor yet |
| Notifications | on | Existing Firestore notification stream and helper service |
| Settings | on | Existing local UI settings plus new persistent preference service |
| Activity history | on | Private activity service API; activity timeline UI still pending |
| User connections | off | Not implemented |
| Admin panel | off | Not implemented |
| Guest access | on | Existing guest/local browsing behavior; cloud writes still require auth |

To customize a future integration, define `window.UNIVERSAL_EXPERIENCE_CONFIG` before `universal-config.js` loads. Do not enable a feature flag until its UI, backend operations, rules, tests and deployment are complete.

## Available service APIs

```js
// Current signed-in user's private profile only
const profile = await UniversalExperience.ProfileService.get();
await UniversalExperience.ProfileService.updatePrivate({ bio: 'A short introduction' });

// Persist a supported preference section
await UniversalExperience.SettingsService.save('appearance', {
  mode: 'system', reducedMotion: true
});
const preferences = await UniversalExperience.SettingsService.get();

// Private activity metadata; never include message text, credentials, phone or student ID
await UniversalExperience.ActivityService.record(
  'profile.updated', 'Updated profile biography', 'profile'
);
const recentActivity = await UniversalExperience.ActivityService.recent(30);

// Existing per-user notifications
const notifications = await UniversalExperience.NotificationService.list(50);
await UniversalExperience.NotificationService.markRead(notifications[0].id);
```

## Firestore changes

- `/users/{uid}` remains private to its owner. The rules now accept the actual profile payload (`updatedAt` is allowed and `id` is optional; if supplied it must match the UID).
- `/users/{uid}/settings/{settingId}` is owner-only.
- `/users/{uid}/activity/{activityId}` is owner-readable and append-only from the client.
- Existing notification, marketplace, public profile and direct chat rules remain in the same rules file.

Publish the complete `firestore.rules` file to the exact Firebase project configured in `firebase-config.js`. Do not use public read/write rules.

## Implementation phases still required by the master specification

1. Profile UX: public profile routes, avatar/banner crop-preview, configurable sections, privacy policy enforcement for each read surface.
2. Messaging: group conversations, membership roles, read receipts, typing/presence, reactions, reply/forward/pin, search, archive/mute/block/report.
3. Attachments: staged picker, MIME/size validation, progress, secure signed upload, authorized download, media gallery; Supabase remains the configured storage provider.
4. AI: persistent chatbot history/context controls and a separate allow-listed AI action registry with confirmation, authorization, audit and rate limits. No arbitrary AI-generated Firestore writes.
5. Notifications: persistent preferences plus optional email/push delivery and quiet hours.
6. Settings/security: sessions, recovery, MFA where supported, privacy enforcement, export and trusted account deletion workflow.
7. Dashboard, activity timeline, connections and RBAC admin tools.
8. Adapter interfaces and contract tests for non-Firebase auth/database/realtime providers.
9. Automated tests: emulator rules tests, two-account authorization tests, mobile/responsive tests and Vercel end-to-end tests.

## Deployment notes

- Hosting remains Vercel. Firebase Hosting is not used.
- Firebase is still used for Authentication and Firestore only.
- Supabase is used only for Storage. The service-role key must remain in Vercel environment variables.
- The Agent37 key must remain server-side in Vercel environment variables.
- After updating source, commit and push to the repository connected to Vercel. Publish Firestore rules separately; a rules publish does not require a website redeploy unless frontend code also changed.
