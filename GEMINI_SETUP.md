# UniTrade + Google Gemini setup

UniTrade now calls the **Google Gemini API directly** from its Vercel serverless backend using Google's official `@google/genai` JavaScript SDK.

## Gemini-powered experiences

1. **UniTrade AI Assistant** (`POST /api/gemini-chat`): Gemini answers questions about UniTrade, helps users draft listings/messages and explains safe campus exchange practices. It does not have access to live inventory or private user records.
2. **AI Wish** (`POST /api/gemini-action`): Gemini interprets a signed-in user's request and may propose one of four allow-listed actions: update profile biography, update profile name, change profile visibility, or change appearance. The server validates the proposal, the client validates it again, and the user must explicitly confirm before the action runs.

## Create a Gemini API key

1. Open https://aistudio.google.com/apikey.
2. Sign in and create an API key.
3. In Vercel → Project → Settings → Environment Variables, add:
   - `GEMINI_API_KEY` = your Google AI Studio API key
   - `GEMINI_MODEL` = `gemini-3.8-flash` (optional; this is the default)
4. Apply the variables to Production (and Preview if needed).
5. Redeploy the project.

The key is read only by server-side API routes. Never place it in `index.html`, `script.js`, `gemini-widget.js`, Firebase config or any other public browser file. Never commit it to GitHub.

## Runtime requirements

- Node.js 22 or later (configured in `package.json`)
- Dependency: `@google/genai`
- Vercel serverless functions enabled for the `/api` directory

## Routes

- `POST /api/gemini-chat` — body `{ "message": "..." }`; returns `{ "success": true, "provider": "Google Gemini", "model": "...", "reply": "..." }`.
- `POST /api/gemini-action` — requires a valid Firebase ID token in the Authorization header; body `{ "request": "..." }`; returns a clarification, unsupported response or validated allow-listed proposal. It never executes the proposal.

## Test after deployment

1. Open the UniTrade AI Assistant and ask: "What is UniTrade and how do I create a listing?"
2. Confirm the response is returned and the Vercel function logs show a successful `/api/gemini-chat` invocation.
3. Sign in with a verified Firebase account and open AI Wish.
4. Try "Change my appearance to dark mode". Confirm the proposal is shown, cancel it, and verify no change occurred.
5. Repeat and confirm the proposal. Verify the appearance changes only after confirmation.
6. Try an unsupported request such as "delete my account". It must be rejected.
7. Test an invalid/missing API key and quota exhaustion to confirm friendly errors.

## Prize submission note

After deployment and successful testing, select **Google Gemini** under "AI your project calls" and enter **Best Use of the Google Gemini API** only if the event rules permit this use and you can demonstrate the working Gemini-powered features. Merely adding an API key or changing labels is not enough.

## Security and limitations

- Gemini does not receive private profile data, direct messages, passwords, payment credentials or full Firestore records.
- The Q&A route is publicly callable and needs durable rate limiting/abuse monitoring before broad public launch.
- API usage and quotas are controlled by the Google AI Studio project/key.
- No live inventory search is claimed by the chatbot.
