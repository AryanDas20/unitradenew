/*
 * Universal Website Experience configuration for UniTrade.
 * Keep UniTrade branding and business rules in the host application.
 * Disable modules that are not yet implemented or deployed.
 */
(function () {
  const defaults = {
    app: { id: 'unitrade', name: 'UniTrade', context: 'A campus reuse and marketplace platform.' },
    adapters: { auth: 'firebase', database: 'firestore', storage: 'supabase', realtime: 'firestore' },
    features: {
      profile: true,
      directMessaging: true,
      groupMessaging: false,
      attachments: false,
      aiChatbot: true,
      aiActions: false,
      notifications: true,
      settings: true,
      activityHistory: true,
      userConnections: false,
      adminPanel: false,
      guestAccess: true
    },
    profile: {
      fields: ['name', 'photoURL', 'bio', 'college', 'course', 'department', 'year', 'hostel', 'city'],
      privateFields: ['email', 'phone', 'studentId'],
      tabs: ['overview', 'personal', 'activity', 'preferences', 'security']
    },
    theme: { inheritHostTokens: true, accent: 'inherit' },
    limits: { profileImageBytes: 3145728, messageTextLength: 2000, activityPageSize: 30 }
  };
  const supplied = window.UNIVERSAL_EXPERIENCE_CONFIG || {};
  window.UniTradeExperienceConfig = Object.freeze({
    ...defaults,
    ...supplied,
    app: { ...defaults.app, ...(supplied.app || {}) },
    adapters: { ...defaults.adapters, ...(supplied.adapters || {}) },
    features: { ...defaults.features, ...(supplied.features || {}) },
    profile: { ...defaults.profile, ...(supplied.profile || {}) },
    theme: { ...defaults.theme, ...(supplied.theme || {}) },
    limits: { ...defaults.limits, ...(supplied.limits || {}) }
  });
})();
