/*
 * UniTrade Supabase public client configuration.
 * The anon/publishable key is intended for browser use. It is NOT a service-role key.
 * Private Supabase and Firebase Admin credentials belong only in Vercel Environment Variables.
 */
(function () {
  const config = window.UNITRADE_SUPABASE_CONFIG || {
    url: 'https://ktkuobvvbmwyxxjnkogh.supabase.co',
    anonKey: 'sb_publishable_XRKrsHlObrzFg_zu0QO3KA_Z_oVGkkq',
    bucket: 'unitrade-media',
    privateBucket: 'unitrade-private'
  };
  const invalid = value => !value || /YOUR_SUPABASE|REPLACE_WITH/i.test(String(value));
  const missing = ['url', 'anonKey', 'bucket'].filter(key => invalid(config[key]));
  window.unitradeSupabaseConfig = config;
  window.unitradeSupabaseReady = missing.length === 0 && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url);
  window.unitradeSupabaseError = window.unitradeSupabaseReady
    ? ''
    : `Supabase Storage is not configured. Add valid Supabase URL, anon/publishable key and bucket in supabase-config.js. Missing or invalid: ${missing.join(', ') || 'project URL'}.`;
  if (!window.unitradeSupabaseReady) console.warn('[UniTrade]', window.unitradeSupabaseError);
})();
