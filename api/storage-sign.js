const crypto = require('crypto');
const { getSupabaseAdmin, getBucket, requireFirebaseUser, sendError } = require('./_lib/storage-auth');

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const KINDS = new Map([
  ['listing', 'listing-images'],
  ['profile-avatar', 'profile-images'],
  ['profile-banner', 'profile-images']
]);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  try {
    const user = await requireFirebaseUser(req);
    const kind = String(req.body?.kind || '');
    const contentType = String(req.body?.contentType || '');
    const size = Number(req.body?.size || 0);
    if (!KINDS.has(kind)) return res.status(400).json({ error: 'Unsupported upload type.' });
    if (!TYPES.has(contentType)) return res.status(400).json({ error: 'Only JPG, PNG and WebP images are accepted.' });
    const maxSize = kind === 'listing' ? 5 * 1024 * 1024 : 3 * 1024 * 1024;
    if (!Number.isFinite(size) || size <= 0 || size > maxSize) return res.status(413).json({ error: `Image must be no larger than ${Math.round(maxSize / 1024 / 1024)} MB.` });
    const extension = contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/png' ? 'png' : 'webp';
    const prefix = KINDS.get(kind);
    const path = `${prefix}/${user.uid}/${crypto.randomUUID()}.${extension}`;
    const supabase = getSupabaseAdmin();
    const bucket = getBucket();
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path, { upsert: false });
    if (error) throw error;
    const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(path);
    return res.status(200).json({ path, token: data.token, publicUrl: publicData.publicUrl });
  } catch (error) { return sendError(res, error); }
};
