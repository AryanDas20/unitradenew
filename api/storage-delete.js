const { getSupabaseAdmin, getBucket, getPrivateBucket, requireFirebaseUser, sendError } = require('./_lib/storage-auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  try {
    const user = await requireFirebaseUser(req);
    const path = String(req.body?.path || '');
    const publicOwned = path.startsWith(`listing-images/${user.uid}/`) || path.startsWith(`profile-images/${user.uid}/`);
    const privateOwned = /^chat-attachments\/[A-Za-z0-9_-]{10,128}\/[A-Za-z0-9_-]+\//.test(path) && path.split('/')[2] === user.uid;
    if ((!publicOwned && !privateOwned) || path.includes('..') || path.length > 500) return res.status(403).json({ error: 'You can only delete files belonging to your own account.' });
    const bucket = privateOwned ? getPrivateBucket() : getBucket();
    const { error } = await getSupabaseAdmin().storage.from(bucket).remove([path]);
    if (error) throw error;
    return res.status(200).json({ ok: true });
  } catch (error) { return sendError(res, error); }
};
