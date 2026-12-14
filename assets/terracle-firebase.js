// Public Firebase web SDK configuration; this is not a service-account key.
// Keep website writes disabled until Functions, rules, App Check and privacy text are verified.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app-check.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {getFirestore} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-functions.js';
export const firebaseConfig={
  apiKey:'AIzaSyCbOx4En-N3voQ2T0v8GpJ5PDGMq6Q40QM',
  authDomain:'terracle-web.firebaseapp.com',
  projectId:'terracle-web',
  storageBucket:'terracle-web.firebasestorage.app',
  messagingSenderId:'376000966758',
  appId:'1:376000966758:web:e29e0e754dbca0da86bda7'
};
import {features} from './terracle-features.js?v=1';
export {features};
export const app=initializeApp(firebaseConfig);
if(features.appCheckSiteKey){
  initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(features.appCheckSiteKey),isTokenAutoRefreshEnabled:true});
}
export const auth=getAuth(app);
export const db=getFirestore(app);
export const functions=getFunctions(app,'asia-northeast3');
export const invoke=(name,data)=>httpsCallable(functions,name,{timeout:20000})(data);
