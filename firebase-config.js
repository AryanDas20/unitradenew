/*
 * UniTrade Firebase Web SDK bootstrap for Authentication and Firestore only.
 * Firebase Web app configuration is public client configuration, not an admin credential.
 * Replace the values below with the Web App config from your own Firebase project.
 * Never place a service-account key or Firebase Admin credential in this file.
 */
(function () {
  const firebaseConfig = window.UNITRADE_FIREBASE_CONFIG || {
    apiKey: "AIzaSyAkRpSfsPMD0L5dFbX0YlC2t7L1h3pmXss",
  authDomain: "unitradenew.firebaseapp.com",
  projectId: "unitradenew",
  storageBucket: "unitradenew.firebasestorage.app",
  messagingSenderId: "918131434361",
  appId: "1:918131434361:web:b3276a712c3111d14245a8",
  measurementId: "G-67QPCQ89MS"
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
