# UniTrade — Supabase Storage setup (Firebase remains Auth + Firestore)

## What each service does

- Firebase Authentication: email/password and Google sign-in.
- Cloud Firestore: UniTrade accounts, listings, requests, trades, reports, chat and other database records.
- Supabase Storage: listing photos and future supported profile images only.
- Vercel: static website hosting plus secure API endpoints for signed uploads and deletion.
- Agent37: AI chat through the existing server-side proxy.

Firebase Storage is not used by this version.

## 1. Configure Firebase (Auth + Firestore)

1. Open https://console.firebase.google.com/ and create/select your UniTrade project.
2. Register a Web App under Project settings → General → Your apps.
3. Copy its Web App config into `firebase-config.js`. This file needs `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, and `appId`. There is no `storageBucket` requirement.
4. In Authentication → Sign-in method, enable Email/Password and Google.
5. In Authentication → Settings → Authorized domains, add `localhost`, `127.0.0.1`, and your Vercel hostname.
6. Create Cloud Firestore.
7. Install and sign in to Firebase CLI from the project folder:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
```

Choose the same Firebase project and the `default` alias. Then deploy only Firestore rules and indexes:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

Do not enable Firebase Storage for UniTrade; it is not used.

## 2. Configure Supabase Storage

1. Open https://supabase.com/dashboard/ and create a Supabase project.
2. Open Project Settings → API. Copy the Project URL and anon/publishable key.
3. Edit `supabase-config.js`:
   - Replace `https://YOUR_SUPABASE_PROJECT_REF.supabase.co` with the Project URL.
   - Replace `YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY` with the anon/publishable key.
   - Keep bucket as `unitrade-media` unless you choose another name.
4. In Supabase Storage, create a bucket named `unitrade-media`.
5. Set the bucket to **Public** because marketplace listing photos are intended to be viewable by other students. Set the maximum file size to **5 MB**. Do not upload private documents or sensitive files to this bucket.
6. Do not create an unrestricted anonymous upload policy. Uploads are authorized by the Vercel API, which verifies the signed-in Firebase user and creates a short-lived signed upload URL. The service-role key never reaches the browser.

## 3. Configure Vercel server secrets

In Vercel → your UniTrade project → Settings → Environment Variables, add all of these for Production, Preview and Development as appropriate:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Supabase Project URL (same as `supabase-config.js`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role/secret key from Project Settings → API; server only |
| `SUPABASE_BUCKET` | `unitrade-media` |
| `FIREBASE_SERVICE_ACCOUNT` | Entire Firebase Admin service-account JSON, pasted as one-line JSON |
| `AGENT37_API_KEY` | Your Agent37 API key |
| `AGENT37_INSTANCE_ID` | Your Agent37 instance ID, or use `AGENT37_INSTANCE_URL` instead |

To create the Firebase Admin service account JSON, open Firebase Console → Project settings → Service accounts → Generate new private key. The service account must belong to the same Firebase project as `firebase-config.js`.

**Never** put `SUPABASE_SERVICE_ROLE_KEY`, the Firebase service-account JSON, or the Agent37 API key in frontend files, GitHub, screenshots, or chat messages. If a private key is accidentally exposed, revoke/rotate it immediately.

## 4. Push and deploy

1. Put the contents of this folder in the GitHub repository root. `index.html`, `vercel.json`, `package.json`, `api/`, and `supabase-config.js` must be at the repository root.
2. Commit and push the changes.
3. In Vercel, import/connect that repository.
4. Framework Preset: **Other**. Root Directory: the folder containing `index.html` and `api/` (use `./` if files are directly in the repository root; use `unitradeneo-main` only if the whole project folder is nested inside the repository).
5. No build command is required. Vercel installs `package.json` dependencies for the API functions.
6. Add all Vercel environment variables above, then redeploy.

## 5. Test the integration

1. Open the deployed Vercel website and create/sign in to a Firebase account.
2. Verify the account email; uploads are blocked until Firebase marks the email as verified.
3. Create a marketplace listing and attach one JPG/PNG/WebP image no larger than 5 MB.
4. Confirm the listing record appears in Firestore and the image object appears in Supabase Storage under `listing-images/<firebase-user-uid>/`.
5. Open the listing from another test account to confirm the public image URL is readable.
6. Delete your own listing and confirm its uploaded image is removed from Supabase Storage.
7. Try an image larger than 5 MB or an unsupported file type; the browser should reject it.

## 6. Troubleshooting

- `Supabase Storage is not configured`: check the URL, anon key and bucket in `supabase-config.js`, then redeploy.
- `Secure file storage is temporarily unavailable`: check Vercel function logs and the `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`, and `FIREBASE_SERVICE_ACCOUNT` environment variables.
- `Your sign-in session could not be verified`: make sure the Firebase service account belongs to the same Firebase project as the website's Firebase Web config, and sign in again.
- `Verify your email address`: complete Firebase email verification.
- `Bucket not found`: create the bucket and ensure its name matches `supabase-config.js` and `SUPABASE_BUCKET` exactly.
- Upload succeeds but photo cannot be viewed: confirm the `unitrade-media` bucket is Public. Public means anyone with the object URL can view marketplace photos; do not store private files there.
- API returns 404: make sure the GitHub repository root contains the `api/` folder and Vercel Root Directory points to the folder containing `index.html` and `api/`.

## Security design

The browser uses only the Supabase anon/publishable key and a short-lived upload token. Every sign/delete request includes a Firebase ID token. The Vercel API verifies that token with Firebase Admin. It creates signed upload links only for the authenticated user's own folder and permits deletion only within that user's own folder. The Supabase service-role key and Firebase Admin credentials remain server-side.
