/*
 * UniTrade Firebase Web SDK bootstrap for Authentication and Firestore only.
 * Firebase Web app configuration is public client configuration, not an admin credential.
 * Replace the values below with the Web App config from your own Firebase project.
 * Never place a service-account key or Firebase Admin credential in this file.
 */
(function () {
  const firebaseConfig = window.UNITRADE_FIREBASE_CONFIG || {
    apiKey: "REPLACE_WITH_FIREBASE_WEB_API_KEY",
    authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
    projectId: "REPLACE_WITH_PROJECT_ID",
    messagingSenderId: "REPLACE_WITH_MESSAGING_SENDER_ID",
    appId: "REPLACE_WITH_FIREBASE_APP_ID"
  };

  const required = ['apiKey', 'authDomain', 'projectId', 'appId'];
  const placeholder = value => !value || /REPLACE_WITH|example-fb860|YOUR_PROJECT/i.test(String(value));
  const missing = required.filter(key => placeholder(firebaseConfig[key]));

  if (missing.length) {
    window.unitradeFirebaseReady = false;
    window.unitradeFirebaseError = `Firebase is not configured. Add your Firebase Web App values in firebase-config.js. Missing: ${missing.join(', ')}.`;
    console.warn('[UniTrade]', window.unitradeFirebaseError);
    return;
  }

  try {
    if (!window.firebase || !Array.isArray(window.firebase.apps)) {
      throw new Error('Firebase SDK failed to load. Check the Firebase CDN scripts and browser network access.');
    }
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    if (typeof firebase.auth !== 'function' || typeof firebase.firestore !== 'function') {
      throw new Error('Firebase Authentication or Firestore SDK did not load.');
    }

    window.unitradeAuth = firebase.auth();
    window.unitradeDb = firebase.firestore();
    window.unitradeGoogleProvider = new firebase.auth.GoogleAuthProvider();
    window.unitradeFirebaseError = '';
    window.unitradeFirebaseReady = true;
    console.info('[UniTrade] Firebase initialized for project:', firebaseConfig.projectId);
  } catch (error) {
    window.unitradeFirebaseReady = false;
    window.unitradeFirebaseError = error && error.message ? error.message : String(error);
    console.error('[UniTrade] Firebase initialization failed:', window.unitradeFirebaseError);
  }
})();
