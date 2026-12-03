/* Lightweight, domain-neutral services for the host website. Firebase Auth + Firestore
 * are the current adapters. Supabase remains the file-object provider via storage-service.js.
 * No arbitrary AI database operations are exposed here.
 */
(function () {
  'use strict';
  const config = window.UniTradeExperienceConfig || {};
  const enabled = name => config.features?.[name] === true;
  const db = () => {
    if (!window.unitradeFirebaseReady || !window.unitradeDb) throw new Error('Firebase/Firestore is not ready.');
    return window.unitradeDb;
  };
  const user = () => {
    const current = window.unitradeAuth?.currentUser;
    if (!current) throw new Error('Sign in to use this account feature.');
    return current;
  };
  const stamp = () => window.firebase.firestore.FieldValue.serverTimestamp();

  const ProfileService = Object.freeze({
    async get(uid) {
      const current = user();
      if (uid && uid !== current.uid) throw new Error('Private profile data is only available to its owner.');
      const snap = await db().collection('users').doc(current.uid).get();
      return snap.exists ? { uid: current.uid, ...snap.data() } : null;
    },
    async updatePrivate(fields) {
      const current = user();
      const allowed = ['name','photoURL','college','collegeShort','collegeKey','collegeAliases','course','department','city','year','hostel','bio','phone','phoneVerified','studentId'];
      const patch = {};
      allowed.forEach(key => { if (Object.prototype.hasOwnProperty.call(fields || {}, key)) patch[key] = fields[key]; });
      patch.email = current.email || '';
      patch.emailVerified = !!current.emailVerified;
      patch.updatedAt = stamp();
      await db().collection('users').doc(current.uid).set(patch, { merge: true });
      return true;
    }
  });

  const SettingsService = Object.freeze({
    async get() {
      const current = user();
      const snap = await db().collection('users').doc(current.uid).collection('settings').doc('preferences').get();
      return snap.exists ? snap.data() : {};
    },
    async save(section, values) {
      const current = user();
      if (!['appearance','communication','privacy','accessibility'].includes(section)) throw new Error('Unsupported settings section.');
      const safe = values && typeof values === 'object' && !Array.isArray(values) ? values : {};
      await db().collection('users').doc(current.uid).collection('settings').doc('preferences').set({
        [section]: safe, updatedAt: stamp()
      }, { merge: true });
      return true;
    }
  });

  const ActivityService = Object.freeze({
    async record(type, label, module = 'account', metadata = {}) {
      const current = user();
      const clean = value => String(value || '').slice(0, 160);
      const safeMetadata = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata : {};
      // Do not place message bodies, credentials, phone numbers or student IDs in activity metadata.
      await db().collection('users').doc(current.uid).collection('activity').add({
        type: clean(type).slice(0, 60), label: clean(label), module: clean(module).slice(0, 60),
        metadata: safeMetadata, createdAt: stamp()
      });
    },
    async recent(limit = config.limits?.activityPageSize || 30) {
      const current = user();
      const safeLimit = Math.max(1, Math.min(50, Number(limit) || 30));
      const snap = await db().collection('users').doc(current.uid).collection('activity')
        .orderBy('createdAt', 'desc').limit(safeLimit).get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
  });

  const NotificationService = Object.freeze({
    async list(limit = 50) {
      const current = user();
      const snap = await db().collection('users').doc(current.uid).collection('notifications')
        .orderBy('createdAt', 'desc').limit(Math.max(1, Math.min(100, Number(limit) || 50))).get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    },
    async markRead(notificationId) {
      const current = user();
      await db().collection('users').doc(current.uid).collection('notifications').doc(String(notificationId))
        .update({ read: true, readAt: stamp() });
    },
    async markAllRead(items) {
      const current = user();
      const batch = db().batch();
      (items || []).filter(item => item && item.id && !item.read).slice(0, 50).forEach(item => {
        batch.update(db().collection('users').doc(current.uid).collection('notifications').doc(item.id), { read: true, readAt: stamp() });
      });
      await batch.commit();
    }
  });

  window.UniversalExperience = Object.freeze({
    config,
    isEnabled: enabled,
    ProfileService,
    SettingsService,
    ActivityService,
    NotificationService,
    getCurrentUser: () => window.unitradeAuth?.currentUser || null,
    getDatabaseAdapter: () => db()
  });
  window.dispatchEvent(new CustomEvent('universal-experience:ready'));
})();
