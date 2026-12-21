import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firebaseConfig } from './firebaseConfig';

export const fbEnabled = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('PASTE');

let auth = null;
let db = null;
let A = null, F = null;
if (fbEnabled) {
  A = require('firebase/auth'); F = require('firebase/firestore');
  const { initializeApp } = require('firebase/app');
  const { getAuth, initializeAuth, getReactNativePersistence } = A;
  const { getFirestore, initializeFirestore } = F;
  const app = initializeApp(firebaseConfig);
  if (Platform.OS === 'web') {
    auth = getAuth(app);
    db = getFirestore(app);
  } else {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    db = initializeFirestore(app, { experimentalForceLongPolling: true });
  }
}

export const watchAuth = (cb) => A.onAuthStateChanged(auth, cb);
export const logIn = (email, pass) => A.signInWithEmailAndPassword(auth, email, pass);
export const signUp = (email, pass) => A.createUserWithEmailAndPassword(auth, email, pass);
export const logOut = () => A.signOut(auth);

export function authMessage(e) {
  const c = e?.code || '';
  if (c.includes('invalid-email')) return 'الإيميل غير صحيح';
  if (c.includes('weak-password')) return 'كلمة السر ضعيفة (6 حروف على الأقل)';
  if (c.includes('email-already-in-use')) return 'الإيميل ده مسجل قبل كده، سجّل دخول';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found'))
    return 'الإيميل أو كلمة السر غلط';
  if (c.includes('network')) return 'مفيش اتصال بالإنترنت';
  return 'حصلت مشكلة، جرّب تاني';
}

export function connectFirebase(uid, onTasks, onState) {
  const coll = F.collection(db, 'users', uid, 'tasks');
  let first = true;
  const unsub = F.onSnapshot(
    coll,
    (snap) => {
      onTasks(snap.docs.map((d) => d.data()), snap.metadata.fromCache, first);
      first = false;
      onState(snap.metadata.fromCache ? 'slow' : 'synced');
    },
    () => onState('error')
  );
  return {
    save: (t) => F.setDoc(F.doc(coll, t.id), t).catch(() => onState('error')),
    remove: (id) => F.deleteDoc(F.doc(coll, id)).catch(() => onState('error')),
    close: unsub,
  };
}
