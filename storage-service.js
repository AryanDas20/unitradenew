/* UniTrade storage adapter. Current provider: Firebase Storage. */
(() => {
  'use strict';
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_IMAGES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const safeName = name => String(name || 'image').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-90);
  const makeId = () => (window.crypto && typeof crypto.randomUUID === 'function')
    ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  function requireStorage() {
    const storage = window.unitradeStorage;
    if (!window.unitradeFirebaseReady || !storage) {
      throw new Error('Image storage is not configured. Enable Firebase Storage and load the Firebase Storage SDK.');
    }
    return storage;
  }

  function validateImage(file, maxBytes = MAX_IMAGE_BYTES) {
    if (!(file instanceof File)) throw new Error('Choose a valid image file.');
    if (!ALLOWED_IMAGES.has(file.type)) throw new Error('Use a JPG, PNG or WebP image.');
    if (file.size <= 0 || file.size > maxBytes) throw new Error(`Image must be smaller than ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }

  function uploadImage(file, path, onProgress, maxBytes = MAX_IMAGE_BYTES) {
    validateImage(file, maxBytes);
    const storage = requireStorage();
    const ref = storage.ref().child(path);
    const task = ref.put(file, { contentType: file.type, cacheControl: 'public,max-age=3600' });
    return new Promise((resolve, reject) => {
      task.on('state_changed', snapshot => {
        if (typeof onProgress === 'function') {
          const pct = snapshot.totalBytes ? Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100) : 0;
          onProgress(pct);
        }
      }, reject, async () => {
        try { resolve({ url: await task.snapshot.ref.getDownloadURL(), path }); }
        catch (error) { reject(error); }
      });
    });
  }

  window.UniTradeStorage = Object.freeze({
    uploadListingImage(file, uid, onProgress) {
      if (!uid) return Promise.reject(new Error('Sign in before uploading an image.'));
      const path = `listing-images/${uid}/${makeId()}_${safeName(file.name)}`;
      return uploadImage(file, path, onProgress, MAX_IMAGE_BYTES);
    },
    uploadProfileImage(file, uid, kind = 'avatar', onProgress) {
      if (!uid) return Promise.reject(new Error('Sign in before uploading a profile image.'));
      const path = `profile-images/${uid}/${kind}_${makeId()}_${safeName(file.name)}`;
      return uploadImage(file, path, onProgress, 3 * 1024 * 1024);
    },
    async delete(path) {
      if (!path || typeof path !== 'string') return;
      await requireStorage().ref().child(path).delete();
    }
  });
})();
