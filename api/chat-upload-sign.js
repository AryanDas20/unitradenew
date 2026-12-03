const crypto = require('crypto');
const { getFirebaseAdmin, getSupabaseAdmin, getPrivateBucket, requireFirebaseUser, sendError } = require('./_lib/storage-auth');

const ALLOWED = new Set([
  'image/jpeg','image/png','image/webp','image/gif','application/pdf',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/wav','audio/webm'
]);
const MAX = 15 * 1024 * 1024;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
  try {
    const user = await requireFirebaseUser(req);
    const chatId = String(req.body?.chatId || '');
    const name = String(req.body?.filename || 'attachment').slice(0, 140).replace(/[\\/\u0000-\u001f]/g, '_');
    const contentType = String(req.body?.contentType || '');
    const size = Number(req.body?.size || 0);
    if (!/^[A-Za-z0-9_-]{10,128}$/.test(chatId)) return res.status(400).json({ error: 'Invalid conversation.' });
    if (!ALLOWED.has(contentType)) return res.status(415).json({ error: 'This file type is not permitted for chat attachments.' });
    if (!Number.isFinite(size) || size <= 0 || size > MAX) return res.status(413).json({ error: 'Chat attachments must be no larger than 15 MB each.' });
    const chat = await getFirebaseAdmin().firestore().collection('chats').doc(chatId).get();
    if (!chat.exists || !(chat.data()?.participants || []).includes(user.uid) || chat.data()?.status === 'archived') {
      return res.status(403).json({ error: 'Only active conversation members can upload attachments.' });
    }
    const path = `chat-attachments/${chatId}/${user.uid}/${crypto.randomUUID()}`;
    const { data, error } = await getSupabaseAdmin().storage.from(getPrivateBucket()).createSignedUploadUrl(path, { upsert: false });
    if (error) throw error;
    return res.status(200).json({ path, token: data.token, bucket: getPrivateBucket(), filename: name, contentType, size });
  } catch (error) { return sendError(res, error); }
};
