# UniTrade + Agent37 setup

Agent37 is used by two distinct experiences:

1. **UniTrade AI chatbot** — floating Q&A about UniTrade and its configured assistant context. Signed-in users can save conversations in their private Firestore account history; guests are not given cloud history.
2. **AI Wish** — a separate action-intent interpreter inside Account Centre. It does not execute arbitrary instructions. It can return proposals only for four registered actions: update profile name, update biography, change profile visibility, and change appearance. The user sees the proposal and must confirm it before the local allow-listed function performs the update.

## Required Agent37 setup

1. In Agent37 Cloud, create/select a healthy Hermes instance that supports `POST /v1/responses`.
2. Create an Agent37 API key. Keep it private.
3. In Vercel → Project → Settings → Environment Variables, set:
   - `AGENT37_API_KEY`
   - `AGENT37_INSTANCE_ID`, or alternatively `AGENT37_INSTANCE_URL` as an HTTPS instance origin
   - Optional reusable-context values: `UNIVERSAL_APP_NAME`, `UNIVERSAL_APP_CONTEXT` and `AGENT37_SYSTEM_INSTRUCTIONS`
4. Redeploy the Vercel project after adding/changing variables.

For another host website, set `UNIVERSAL_APP_NAME` and `UNIVERSAL_APP_CONTEXT` in Vercel; the Q&A proxy will use those values instead of the UniTrade default context. `AGENT37_SYSTEM_INSTRUCTIONS` can replace the default instructions. These are server-side configuration values and should be reviewed like other trusted prompt configuration.

The API key is read only in server-side functions (`api/agent37-chat.js` and `api/agent37-action.js`). Never add it to `agent37-widget.js`, `index.html`, `firebase-config.js`, or other browser assets.

## Routes

- `POST /api/agent37-chat` — body `{ "message": "...", "session_id": "..." }`; returns an assistant reply and, where supplied, an Agent37 session reference.
- `POST /api/agent37-action` — requires a verified Firebase ID token; body `{ "request": "..." }`; returns a clarification, an unsupported response or an allow-listed action proposal. This route never runs the proposed action itself.

## AI Wish safety boundary

The action parser accepts only `profile.updateBio`, `profile.updateName`, `profile.setVisibility` and `settings.setAppearance`. Argument values are validated server-side and then independently validated by the client ActionService registry. A signed-in user must explicitly confirm the proposal. Arbitrary SQL, Firestore queries, code execution, account deletion or unregistered business actions are not supported.

## Important limitations

- The chatbot uses the configured shared Agent37 instance. A session reference is not a substitute for application-level multi-tenant data access controls.
- The Q&A route is a public website endpoint and needs production rate limiting/abuse controls before broad release. It must not be trusted with secrets or private user records.
- Agent37 is not connected to live marketplace listings or private Firestore records by this integration; the assistant must not be assumed to know current inventory.
- AI conversation history is an account-scoped convenience feature. It depends on deployed Firestore rules and is not saved for guest users.
- AI Wish is intentionally narrow; adding new actions requires a backend validator and a registered permission-checked execution function.

## Basic verification

After deployment, test the Q&A assistant, open History while signed in, create a second conversation, open/delete it, and confirm history is private to the signed-in account. Then test AI Wish for each supported action, confirm before execution, cancel one proposal and try an unsupported request. Verify that no change occurs before confirmation.
