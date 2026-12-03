const { getSupabaseAdmin, getBucket, requireFirebaseUser, sendError } = require('./_lib/storage-auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  try {
    const user = await requireFirebaseUser(req);
    const path = String(req.body?.path || '');
    const allowed = path.startsWith(`listing-images/${user.uid}/`) || path.startsWith(`profile-images/${user.uid}/`);
    if (!allowed || path.includes('..') || path.length > 500) return res.status(403).json({ error: 'You can only delete files belonging to your own account.' });
    const { error } = await getSupabaseAdmin().storage.from(getBucket()).remove([path]);
    if (error) throw error;
    return res.status(200).json({ ok: true });
  } catch (error) { return sendError(res, error); }
};
