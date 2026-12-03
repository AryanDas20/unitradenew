/* UniTrade file storage adapter. Provider: Supabase Storage; identity: Firebase Auth. */
(() => {
  'use strict';
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_IMAGES = new Set(['image/jpeg', 'image/png', 'image/webp']);

  function validateImage(file, maxBytes = MAX_IMAGE_BYTES) {
    if (!(file instanceof File)) throw new Error('Choose a valid image file.');
    if (!ALLOWED_IMAGES.has(file.type)) throw new Error('Use a JPG, PNG or WebP image.');
    if (file.size <= 0 || file.size > maxBytes) throw new Error(`Image must be smaller than ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }

  function requireSupabase() {
    if (!window.unitradeSupabaseReady || !window.unitradeSupabaseConfig) {
      throw new Error(window.unitradeSupabaseError || 'Supabase Storage is not configured.');
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('Supabase client SDK did not load. Check your network connection or content blocker.');
    }
    if (!window.unitradeSupabaseClient) {
      const { url, anonKey } = window.unitradeSupabaseConfig;
      window.unitradeSupabaseClient = window.supabase.createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
    }
    return window.unitradeSupabaseClient;
  }

  async function firebaseToken(uid) {
    const user = window.unitradeAuth?.currentUser;
    if (!user || !uid || user.uid !== uid) throw new Error('Sign in with the account that owns this file before uploading.');
    await user.reload();
    if (!user.emailVerified) throw new Error('Verify your email address before uploading files.');
    return user.getIdToken();
  }

  async function requestJson(url, token, body) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Storage request failed (${response.status}).`);
    return data;
  }

  async function uploadImage(file, uid, kind, onProgress, maxBytes) {
    validateImage(file, maxBytes);
    const client = requireSupabase();
    const token = await firebaseToken(uid);
    if (typeof onProgress === 'function') onProgress(5);
    const signed = await requestJson('/api/storage-sign', token, {
      kind,
      filename: String(file.name || 'image').slice(0, 120),
      contentType: file.type,
      size: file.size
    });
    if (!signed.path || !signed.token || !signed.publicUrl) throw new Error('The secure upload service returned an incomplete upload link.');
    if (typeof onProgress === 'function') onProgress(15);
    const { error } = await client.storage.from(window.unitradeSupabaseConfig.bucket).uploadToSignedUrl(
      signed.path,
      signed.token,
      file,
      { contentType: file.type, cacheControl: '3600', upsert: false }
    );
    if (error) throw new Error(error.message || 'Supabase Storage upload failed.');
    if (typeof onProgress === 'function') onProgress(100);
    return { url: signed.publicUrl, path: signed.path, provider: 'supabase' };
  }

  window.UniTradeStorage = Object.freeze({
    uploadListingImage(file, uid, onProgress) {
      return uploadImage(file, uid, 'listing', onProgress, MAX_IMAGE_BYTES);
    },
    uploadProfileImage(file, uid, kind = 'avatar', onProgress) {
      const safeKind = kind === 'banner' ? 'banner' : 'avatar';
      return uploadImage(file, uid, `profile-${safeKind}`, onProgress, 3 * 1024 * 1024);
    },
    async uploadChatAttachment(file, chatId, onProgress) {
      if (!(file instanceof File)) throw new Error('Choose a valid attachment.');
      if (!chatId || typeof chatId !== 'string') throw new Error('Open a conversation before attaching a file.');
      if (file.size <= 0 || file.size > 15 * 1024 * 1024) throw new Error('Each chat attachment must be no larger than 15 MB.');
      const allowed = new Set(['image/jpeg','image/png','image/webp','image/gif','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/wav','audio/webm']);
      if (!allowed.has(file.type)) throw new Error('This file type is not permitted for chat attachments.');
      const user = window.unitradeAuth?.currentUser;
      if (!user) throw new Error('Sign in before uploading chat attachments.');
      await user.reload();
      if (!user.emailVerified) throw new Error('Verify your email address before uploading files.');
      const token = await user.getIdToken();
      onProgress?.(5);
      const signed = await requestJson('/api/chat-upload-sign', token, { chatId, filename: file.name, contentType: file.type, size: file.size });
      const client = requireSupabase();
      const privateBucket = window.unitradeSupabaseConfig.privateBucket || 'unitrade-private';
      onProgress?.(15);
      const { error } = await client.storage.from(privateBucket).uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type, cacheControl: '3600', upsert: false });
      if (error) throw new Error(error.message || 'Secure chat attachment upload failed.');
      onProgress?.(100);
      return { path: signed.path, name: file.name.slice(0, 140), type: file.type, size: file.size };
    },
    async getChatAttachmentUrl(chatId, path) {
      const user = window.unitradeAuth?.currentUser;
      if (!user) throw new Error('Sign in to view this attachment.');
      const token = await user.getIdToken();
      const result = await requestJson('/api/chat-file', token, { chatId, path });
      if (!result.url) throw new Error('The secure file service did not return a download link.');
      return result.url;
    },
    async delete(path) {
      if (!path || typeof path !== 'string') return;
      const user = window.unitradeAuth?.currentUser;
      if (!user) throw new Error('Sign in before deleting an uploaded file.');
      const token = await user.getIdToken();
      await requestJson('/api/storage-delete', token, { path });
    }
  });
})();
