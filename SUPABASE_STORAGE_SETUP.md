# UniTrade — Supabase Storage setup

Firebase remains the identity provider and Firestore remains the database. Supabase Storage is the only file-object provider in this build.

## Bucket layout

| Bucket | Visibility | Purpose | Suggested object limit |
|---|---|---|---:|
| `unitrade-media` | Public | Listing photos, profile avatars and cover images | 5 MB |
| `unitrade-private` | Private | Direct/group chat attachments | 15 MB |

Do not store private chat files, identity documents or sensitive records in the public media bucket. The private bucket must remain private; do not create an anonymous read policy for it.

## Configure the browser client

1. In Supabase Project Settings → API, copy the Project URL and anon/publishable key.
2. Confirm `supabase-config.js` points to the intended project. The browser config contains only the publishable client key, not a service-role key.
3. Create the two buckets using the names above. Set public visibility only on `unitrade-media`.
4. If you change either name, update `supabase-config.js` and the corresponding Vercel environment variable.

## Configure Firebase

1. Enable the Email/Password and Google providers in Firebase Authentication.
2. Create Firestore and add your deployed domains to Firebase Authentication's Authorized Domains.
3. Deploy `firestore.rules` and `firestore.indexes.json`:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes
   ```

4. Ensure the Admin service account used below belongs to the exact Firebase project configured in `firebase-config.js`.

## Vercel environment variables

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role/secret key; server only |
| `SUPABASE_BUCKET` | `unitrade-media` |
| `SUPABASE_PRIVATE_BUCKET` | `unitrade-private` |
| `FIREBASE_SERVICE_ACCOUNT` | Complete Firebase Admin service-account JSON (single-line JSON value) |

Google Gemini variables are documented in `GEMINI_SETUP.md`. Never expose the Supabase service-role key or Firebase Admin credentials in browser files, GitHub, logs or chat.

## Upload and download design

### Public listing/profile media

The browser sends a Firebase ID token to `/api/storage-sign`. The API verifies the Firebase user and creates a short-lived signed upload token for the caller's own path. The browser uploads with the publishable Supabase client and stores the resulting public URL/path metadata in Firestore.

### Private chat attachments

1. The user selects files; up to five files can be staged before sending.
2. Each file is checked for an explicit MIME allowlist and a 15 MB limit.
3. Only after Send is clicked, the browser calls `/api/chat-upload-sign` with a Firebase ID token and conversation ID.
4. The API confirms the user is an active member of the Firestore conversation and creates a signed upload URL in the private bucket.
5. The chat message stores attachment metadata and the private object path, not a public URL.
6. Opening a file calls `/api/chat-file`. The API checks conversation membership again and issues a short-lived (60-second) signed read URL.

The private bucket's access boundary is therefore enforced by server-side Firebase membership checks; the browser's hidden controls are not the security boundary. Supabase service-role credentials remain server-only.

## Test checklist

- [ ] Listing/profile media uploads to `unitrade-media` and can be viewed as intended.
- [ ] A chat attachment is staged and can be removed before Send.
- [ ] A verified conversation member can upload and open the attachment.
- [ ] A non-member cannot obtain a download URL for the same object path.
- [ ] Files over 15 MB and MIME types outside the allowlist are rejected.
- [ ] The `unitrade-private` bucket is not public and no anonymous read policy is configured.

## Troubleshooting

- `Secure file storage is temporarily unavailable`: inspect Vercel function logs and check the Firebase service account, Supabase URL and service-role key.
- `Verify your email address`: complete Firebase email verification and refresh the session.
- `Bucket not found`: verify exact bucket names and Vercel env values.
- Upload works but chat file cannot open: check `/api/chat-file`, conversation membership and private bucket configuration.
- Listing photos cannot be opened by other users: ensure only `unitrade-media` is public and the stored image URL is valid.
