# Master Specification: Universal Website Experience, Profile, Chat, AI, Settings & Communication System

## Core objective
Build a reusable, modular experience layer that can be integrated into different existing web applications without changing their business purpose, branding, framework, authentication provider, database, storage provider, routes or existing features. Do not create a HackVerse clone. Preserve each host product's identity and business logic.

## Required capability areas

1. **Universal profile:** configurable profile fields and tabs; avatar/banner preview and upload; personal/professional details; completion suggestions; shareable public profile; privacy controls enforced by backend authorization.
2. **Real-time messaging:** responsive direct chat and group chat; user/group discovery; delivery/read indicators; typing/presence; replies, forwarding, editing, deletion, reactions, pinning, search, archive, mute, unread state, blocking and reporting.
3. **Attachments:** staged selection and preview before send; multiple files; caption; MIME/size validation; upload progress; secure signed upload and authorized download; image/PDF/video/audio/document previews.
4. **AI chatbot:** floating configurable assistant, website context, provider adapters, conversation history, search/rename/delete, regenerate/copy, limits and server-side credentials.
5. **AI action assistant:** separate from chatbot; only registered allow-listed application actions; permission validation; confirmation for sensitive/destructive actions; audit records; never execute arbitrary generated SQL, code or database operations.
6. **Notifications:** in-app centre, unread counts, categories, click-through, mark/read/delete and persistent channel preferences, quiet hours and privacy-aware previews.
7. **Settings:** theme inheritance, appearance, account, privacy, security, communication, accessibility, data export and controlled account deletion.
8. **Authentication:** configurable email/password, OAuth, verification, recovery, guest mode, protected routes and logout; never store passwords in application data.
9. **Dashboard:** configurable widgets and shortcuts, with no industry-specific assumptions in the core.
10. **Activity:** private timeline and metadata-only logging where possible; search, filters and export; avoid logging sensitive message bodies or credentials.
11. **Connections:** optional discovery, connection requests, accept/reject/remove, block and contact management.
12. **Administration:** optional RBAC roles, user/content/report moderation, verification, announcements and audit views.
13. **Files:** provider adapters, upload validation, previews, authorized downloads/deletion and usage tracking.
14. **Design system:** inherit host design tokens; responsive, accessible, lightweight, restrained motion and consistent components.
15. **Architecture:** independent services and frontend/auth/database/realtime/AI/storage adapters with clear contracts and tests.
16. **Security:** backend authorization, least privilege, input/output validation, rate limits, secure uploads, private conversation access and no frontend-only trust.
17. **Performance:** pagination, lazy loading, debounced search, efficient listeners, caching, skeletons and recovery without unnecessary reloads.

## Integration workflow

Inspect the full host source; map framework, routes, authentication, database, storage, design tokens and existing account structures; create a compatibility plan; reuse existing providers; integrate behind central feature flags; preserve all existing functionality; test security and UX before enabling each module.

## Acceptance and deliverables

Deliver source code, service interfaces, adapters, schemas, security rules, configuration, integration documentation and a truthful test report. Mark every module as implemented, partial, disabled or not implemented. Never describe mock UI or untested integrations as production-ready. Do not enable a feature flag until its UI, backend, authorization, tests and deployment are complete.

**Core philosophy:** Build the product once. Integrate its capabilities anywhere.
