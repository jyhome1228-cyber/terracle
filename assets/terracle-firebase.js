// Public Firebase web SDK configuration; this is not a service-account key.
// Direct Firestore mode; security is enforced by firestore.rules.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {getFirestore} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
export const firebaseConfig={
  apiKey:'AIzaSyCbOx4En-N3voQ2T0v8GpJ5PDGMq6Q40QM',
  authDomain:'terracle-web.firebaseapp.com',
  projectId:'terracle-web',
  storageBucket:'terracle-web.firebasestorage.app',
  messagingSenderId:'376000966758',
  appId:'1:376000966758:web:e29e0e754dbca0da86bda7'
};
import {features} from './terracle-features.js?v=2';
export {features};
export const app=initializeApp(firebaseConfig);
export const auth=getAuth(app);
export const db=getFirestore(app);
