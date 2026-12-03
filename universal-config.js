/* Portable feature manifest. Host products override values before this file loads. */
(function () {
  'use strict';
  const defaults = {
    app: { id: 'unitrade', name: 'UniTrade', context: 'A campus reuse and marketplace platform.' },
    adapters: { auth: 'firebase', database: 'firestore', storage: 'supabase', realtime: 'firestore', ai: 'google-gemini' },
    features: {
      profile: true, profilePrivacy: true, directMessaging: true, groupMessaging: true,
      attachments: true, aiChatbot: true, aiActions: true, aiHistory: true,
      notifications: true, settings: true, activityHistory: true,
      userConnections: false, adminPanel: false, guestAccess: true
    },
    profile: {
      fields: ['name','photoURL','bannerURL','bio','college','course','department','year','city','website','jobTitle','organization','education','experience','skills','interests','socialLinks'],
      privateFields: ['email','phone','studentId'],
      tabs: ['overview','personal','professional','activity','preferences','security']
    },
    navigation: { chatLauncher: true, accountHub: true, notificationCentre: true },
    permissions: { requireVerifiedEmailForMessaging: true, allowPublicProfiles: true, groupMemberLimit: 20, groupAdminActions: true },
    theme: { inheritHostTokens: true, accent: 'inherit' },
    ai: { provider: 'google-gemini', maxMessageLength: 2000, historyPageSize: 30 },
    storage: { publicBucket: 'unitrade-media', privateBucket: 'unitrade-private', maxChatAttachmentBytes: 15728640, maxChatAttachments: 5 },
    limits: { profileImageBytes: 3145728, messageTextLength: 2000, activityPageSize: 30, conversationPageSize: 60 }
  };
  const supplied = window.UNIVERSAL_EXPERIENCE_CONFIG || {};
  window.UniTradeExperienceConfig = Object.freeze({
    ...defaults, ...supplied,
    app: { ...defaults.app, ...(supplied.app || {}) },
    adapters: { ...defaults.adapters, ...(supplied.adapters || {}) },
    features: { ...defaults.features, ...(supplied.features || {}) },
    profile: { ...defaults.profile, ...(supplied.profile || {}) },
    navigation: { ...defaults.navigation, ...(supplied.navigation || {}) },
    permissions: { ...defaults.permissions, ...(supplied.permissions || {}) },
    theme: { ...defaults.theme, ...(supplied.theme || {}) },
    ai: { ...defaults.ai, ...(supplied.ai || {}) },
    storage: { ...defaults.storage, ...(supplied.storage || {}) },
    limits: { ...defaults.limits, ...(supplied.limits || {}) }
  });
})();
