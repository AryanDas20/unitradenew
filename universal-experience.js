/* Domain-neutral services. Current production adapters: Firebase Auth/Firestore + Supabase Storage. */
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
  const cleanString = (value, max = 240) => String(value ?? '').trim().slice(0, max);
  const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const adapterRegistry = new Map();
  const actionRegistry = new Map();

  const ProfileService = Object.freeze({
    async get(uid) {
      const current = user();
      if (uid && uid !== current.uid) throw new Error('Private profile data is only available to its owner.');
      const snap = await db().collection('users').doc(current.uid).get();
      return snap.exists ? { uid: current.uid, ...snap.data() } : null;
    },
    async updatePrivate(fields) {
      const current = user();
      const allowed = ['name','username','photoURL','photoPath','bannerURL','bannerPath','bio','phone','college','collegeShort','collegeKey','collegeAliases','course','department','city','year','hostel','studentId','jobTitle','organization','education','experience','skills','interests','socialLinks','website','profileVisibility','showLastSeen'];
      const patch = {};
      allowed.forEach(key => { if (Object.prototype.hasOwnProperty.call(fields || {}, key)) patch[key] = fields[key]; });
      if (patch.name !== undefined) patch.name = cleanString(patch.name, 100);
      if (patch.bio !== undefined) patch.bio = cleanString(patch.bio, 500);
      if (patch.profileVisibility !== undefined && !['campus','public','private'].includes(patch.profileVisibility)) throw new Error('Unsupported profile visibility.');
      if (patch.skills !== undefined) patch.skills = Array.isArray(patch.skills) ? patch.skills.slice(0, 30).map(x => cleanString(x, 40)).filter(Boolean) : [];
      if (patch.interests !== undefined) patch.interests = Array.isArray(patch.interests) ? patch.interests.slice(0, 30).map(x => cleanString(x, 40)).filter(Boolean) : [];
      patch.email = current.email || '';
      patch.emailVerified = !!current.emailVerified;
      patch.updatedAt = stamp();
      await db().collection('users').doc(current.uid).set(patch, { merge: true });
      await this.syncPublic(patch);
      return true;
    },
    async syncPublic(patch = {}) {
      const current = user();
      const privateSnap = await db().collection('users').doc(current.uid).get();
      const data = { ...(privateSnap.exists ? privateSnap.data() : {}), ...patch };
      const visibility = ['campus','public','private'].includes(data.profileVisibility) ? data.profileVisibility : 'campus';
      const showLastSeen = data.showLastSeen !== false;
      const publicData = {
        uid: current.uid, accountActive: true, profileVisibility: visibility, showLastSeen,
        name: cleanString(data.name || current.displayName, 100), username: cleanString(data.username, 40).replace(/^@/, ''), college: cleanString(data.college, 160),
        collegeShort: cleanString(data.collegeShort, 40), collegeKey: cleanString(data.collegeKey, 160),
        collegeAliases: Array.isArray(data.collegeAliases) ? data.collegeAliases.slice(0, 12) : [],
        course: cleanString(data.course, 100), department: cleanString(data.department, 100),
        year: cleanString(data.year, 40), hostel: cleanString(data.hostel, 100), city: cleanString(data.city, 100),
        bio: cleanString(data.bio, 500), photoURL: cleanString(data.photoURL || current.photoURL, 1000),
        bannerURL: cleanString(data.bannerURL, 1000), jobTitle: cleanString(data.jobTitle, 100),
        organization: cleanString(data.organization, 120), education: cleanString(data.education, 200),
        experience: cleanString(data.experience, 300), skills: Array.isArray(data.skills) ? data.skills.slice(0, 30) : [],
        interests: Array.isArray(data.interests) ? data.interests.slice(0, 30) : [], website: cleanString(data.website, 300)
      };
      if (showLastSeen) publicData.lastSeenAt = stamp();
      else publicData.lastSeenAt = window.firebase.firestore.FieldValue.delete();
      await db().collection('publicProfiles').doc(current.uid).set(publicData, { merge: true });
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
      const supported = ['appearance','communication','privacy','accessibility','security'];
      if (!supported.includes(section)) throw new Error('Unsupported settings section.');
      const safe = object(values);
      const allowed = {
        appearance: ['mode','accent','fontScale','layout','compactCards','reducedMotion'],
        communication: ['inApp','email','push','chat','groupChat','securityAlerts','marketing','sound','quietHours','messagePreviews'],
        privacy: ['profileVisibility','showLastSeen','showOnline','readReceipts','allowMessagesFrom','hideEmail'],
        accessibility: ['fontScale','highContrast','reducedMotion','keyboardNavigation'],
        security: ['loginAlerts','twoFactorEnabled']
      }[section];
      const patch = {};
      allowed.forEach(key => { if (Object.prototype.hasOwnProperty.call(safe, key)) patch[key] = safe[key]; });
      await db().collection('users').doc(current.uid).collection('settings').doc('preferences').set({ [section]: patch, updatedAt: stamp() }, { merge: true });
      if (section === 'privacy') await ProfileService.updatePrivate({ profileVisibility: patch.profileVisibility || 'campus', showLastSeen: patch.showLastSeen !== false });
      return true;
    }
  });

  const ActivityService = Object.freeze({
    async record(type, label, module = 'account', metadata = {}) {
      const current = user();
      const safeMetadata = object(metadata);
      // Explicit allowlist prevents sensitive payloads and private message text from entering the activity log.
      const cleanMetadata = {};
      ['targetType','targetId','actionId','status'].forEach(key => { if (safeMetadata[key] !== undefined) cleanMetadata[key] = cleanString(safeMetadata[key], 100); });
      await db().collection('users').doc(current.uid).collection('activity').add({
        type: cleanString(type, 60), label: cleanString(label, 160), module: cleanString(module, 60),
        metadata: cleanMetadata, createdAt: stamp()
      });
    },
    async recent(limit = config.limits?.activityPageSize || 30) {
      const current = user();
      const safeLimit = Math.max(1, Math.min(50, Number(limit) || 30));
      const snap = await db().collection('users').doc(current.uid).collection('activity').orderBy('createdAt','desc').limit(safeLimit).get();
      return snap.docs.map(doc => ({ id:doc.id, ...doc.data() }));
    }
  });

  const NotificationService = Object.freeze({
    async list(limit = 50) {
      const current = user();
      const snap = await db().collection('users').doc(current.uid).collection('notifications').orderBy('createdAt','desc').limit(Math.max(1,Math.min(100,Number(limit)||50))).get();
      return snap.docs.map(doc => ({ id:doc.id, ...doc.data() }));
    },
    async markRead(notificationId) {
      const current = user();
      await db().collection('users').doc(current.uid).collection('notifications').doc(String(notificationId)).update({ read:true, readAt:stamp() });
    },
    async markAllRead() {
      const current = user();
      const snap = await db().collection('users').doc(current.uid).collection('notifications').where('read','==',false).limit(100).get();
      const batch = db().batch();
      snap.docs.forEach(doc => batch.update(doc.ref, { read:true, readAt:stamp() }));
      if (!snap.empty) await batch.commit();
      return snap.size;
    },
    async remove(notificationId) {
      const current = user();
      await db().collection('users').doc(current.uid).collection('notifications').doc(String(notificationId)).delete();
    }
  });

  const AIConversationService = Object.freeze({
    async create(title = 'New conversation', sessionId = '') {
      const current = user();
      const ref = db().collection('users').doc(current.uid).collection('aiConversations').doc();
      await ref.set({ title:cleanString(title,100) || 'New conversation', sessionId:cleanString(sessionId,128), createdAt:stamp(), updatedAt:stamp() });
      return ref.id;
    },
    async addMessage(conversationId, role, content) {
      const current = user();
      if (!['user','assistant'].includes(role)) throw new Error('Invalid AI message role.');
      await db().collection('users').doc(current.uid).collection('aiConversations').doc(String(conversationId)).collection('messages').add({ role, content:cleanString(content,12000), createdAt:stamp() });
      await db().collection('users').doc(current.uid).collection('aiConversations').doc(String(conversationId)).update({ updatedAt:stamp() });
    },
    async list(limit = config.ai?.historyPageSize || 30) {
      const current = user();
      const snap = await db().collection('users').doc(current.uid).collection('aiConversations').orderBy('updatedAt','desc').limit(Math.max(1,Math.min(50,Number(limit)||30))).get();
      return snap.docs.map(doc=>({id:doc.id,...doc.data()}));
    },
    async messages(conversationId, limit = 100) {
      const current = user();
      const snap = await db().collection('users').doc(current.uid).collection('aiConversations').doc(String(conversationId)).collection('messages').orderBy('createdAt','asc').limit(Math.max(1,Math.min(100,Number(limit)||100))).get();
      return snap.docs.map(doc=>({id:doc.id,...doc.data()}));
    },
    async rename(conversationId, title) {
      const current = user();
      await db().collection('users').doc(current.uid).collection('aiConversations').doc(String(conversationId)).update({ title:cleanString(title,100) || 'New conversation', updatedAt:stamp() });
    },
    async setSessionId(conversationId, sessionId) {
      const current = user();
      await db().collection('users').doc(current.uid).collection('aiConversations').doc(String(conversationId)).update({ sessionId:cleanString(sessionId,128), updatedAt:stamp() });
    },
    async remove(conversationId) {
      const current = user();
      const ref=db().collection('users').doc(current.uid).collection('aiConversations').doc(String(conversationId));
      // Firestore does not cascade subcollection deletes; drain message batches before deleting the parent.
      while (true) {
        const messages=await ref.collection('messages').limit(400).get();
        if (messages.empty) break;
        const batch=db().batch();
        messages.docs.forEach(doc=>batch.delete(doc.ref));
        await batch.commit();
      }
      await ref.delete();
    },
    async clear() {
      const current=user();
      const collection=db().collection('users').doc(current.uid).collection('aiConversations');
      let removed=0;
      while (true) {
        const rows=await collection.limit(100).get();
        if (rows.empty) break;
        for (const row of rows.docs) { await this.remove(row.id); removed += 1; }
      }
      return removed;
    }
  });

  const ActionService = Object.freeze({
    register(id, definition) {
      if (!/^[a-z][A-Za-z0-9.-]{2,80}$/.test(String(id)) || typeof definition?.execute !== 'function') throw new Error('Invalid allow-listed action definition.');
      actionRegistry.set(id, Object.freeze({ permission:definition.permission || (()=>true), validate:definition.validate || (()=>true), execute:definition.execute, label:cleanString(definition.label || id,100), sensitive:definition.sensitive !== false }));
    },
    list() { return [...actionRegistry.entries()].map(([id,item])=>({id,label:item.label,sensitive:item.sensitive})); },
    async execute(id, args = {}) {
      const current=user();
      if (!enabled('aiActions')) throw new Error('AI actions are disabled by configuration.');
      const action=actionRegistry.get(String(id));
      if (!action) throw new Error('This action is not registered.');
      if (!(await action.permission(current,args))) throw new Error('You do not have permission to perform this action.');
      if (!(await action.validate(args,current))) throw new Error('The requested action data is invalid.');
      await action.execute(args,current);
      await ActivityService.record('ai.action',`Completed ${action.label}`,'ai',{actionId:id,status:'completed'});
      return {ok:true,label:action.label};
    }
  });

  const GroupService = Object.freeze({
    async request(payload) {
      const current=user();
      const response=await fetch('/api/group-chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await current.getIdToken()}`},body:JSON.stringify(payload||{})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Group request failed.');
      return data;
    }
  });

  const AdapterRegistry = Object.freeze({
    register(name, adapter) { if (!name || !adapter || typeof adapter !== 'object') throw new Error('Adapter name and adapter object are required.'); adapterRegistry.set(String(name), Object.freeze({ ...adapter })); },
    get(name) { return adapterRegistry.get(String(name)) || null; },
    list() { return [...adapterRegistry.keys()]; }
  });

  window.UniversalExperience = Object.freeze({
    config, isEnabled:enabled, ProfileService, SettingsService, ActivityService,
    NotificationService, AIConversationService, ActionService, GroupService, AdapterRegistry,
    getCurrentUser:()=>window.unitradeAuth?.currentUser||null,
    getDatabaseAdapter:()=>db(),
    getStorageAdapter:()=>window.UniTradeStorage||null
  });
  window.dispatchEvent(new CustomEvent('universal-experience:ready'));
})();
