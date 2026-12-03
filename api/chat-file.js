const { getFirebaseAdmin, getSupabaseAdmin, getPrivateBucket, requireFirebaseUser, sendError } = require('./_lib/storage-auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  try {
    const user = await requireFirebaseUser(req);
    const chatId = String(req.body?.chatId || '');
    const path = String(req.body?.path || '');
    if (!/^[A-Za-z0-9_-]{10,128}$/.test(chatId) || !path.startsWith(`chat-attachments/${chatId}/`) || path.includes('..') || path.length > 500) {
      return res.status(400).json({ error: 'Invalid attachment reference.' });
    }
    const chat = await getFirebaseAdmin().firestore().collection('chats').doc(chatId).get();
    if (!chat.exists || !(chat.data()?.participants || []).includes(user.uid)) return res.status(403).json({ error: 'You are not allowed to access this conversation attachment.' });
    const { data, error } = await getSupabaseAdmin().storage.from(getPrivateBucket()).createSignedUrl(path, 60);
    if (error) throw error;
    return res.status(200).json({ url: data.signedUrl, expiresIn: 60 });
  } catch (error) { return sendError(res, error); }
};
