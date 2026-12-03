const admin = require('firebase-admin');
const { createClient } = require('@supabase/supabase-js');

function getFirebaseAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured in Vercel.');
    let serviceAccount;
    try { serviceAccount = JSON.parse(raw); }
    catch { throw new Error('FIREBASE_SERVICE_ACCOUNT must be valid JSON.'); }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  return admin;
}

function getSupabaseAdmin() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured in Vercel.');
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

async function requireFirebaseUser(req) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const error = new Error('Sign in to UniTrade before using file storage.');
    error.statusCode = 401;
    throw error;
  }
  try {
    const decoded = await getFirebaseAdmin().auth().verifyIdToken(match[1]);
    if (!decoded.email_verified) {
      const error = new Error('Verify your email address before using file storage.');
      error.statusCode = 403;
      throw error;
    }
    return decoded;
  } catch (error) {
    if (error.statusCode) throw error;
    const authError = new Error('Your sign-in session could not be verified. Sign in again and retry.');
    authError.statusCode = 401;
    throw authError;
  }
}

function getBucket() {
  const bucket = process.env.SUPABASE_BUCKET || 'unitrade-media';
  if (!/^[a-z0-9][a-z0-9._-]{1,62}$/.test(bucket)) throw new Error('SUPABASE_BUCKET has an invalid bucket name.');
  return bucket;
}

function getPrivateBucket() {
  const bucket = process.env.SUPABASE_PRIVATE_BUCKET || 'unitrade-private';
  if (!/^[a-z0-9][a-z0-9._-]{1,62}$/.test(bucket)) throw new Error('SUPABASE_PRIVATE_BUCKET has an invalid bucket name.');
  return bucket;
}

function sendError(res, error) {
  const status = error.statusCode || 500;
  if (status >= 500) console.error('[UniTrade storage API]', error.message || error);
  return res.status(status).json({ error: status >= 500 ? 'Secure file storage is temporarily unavailable. Check the Vercel storage environment variables and server logs.' : error.message });
}

module.exports = { getFirebaseAdmin, getSupabaseAdmin, getBucket, getPrivateBucket, requireFirebaseUser, sendError };
