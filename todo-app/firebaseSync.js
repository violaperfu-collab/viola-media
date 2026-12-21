import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp } from 'firebase/app';
import {
  getAuth, initializeAuth, getReactNativePersistence, onAuthStateChanged,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { getFirestore, initializeFirestore, collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';

export const fbEnabled = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('PASTE');

let auth = null;
let db = null;
if (fbEnabled) {
  const app = initializeApp(firebaseConfig);
  if (Platform.OS === 'web') {
    auth = getAuth(app);
    db = getFirestore(app);
  } else {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    db = initializeFirestore(app, { experimentalForceLongPolling: true });
  }
}

export const watchAuth = (cb) => onAuthStateChanged(auth, cb);
export const logIn = (email, pass) => signInWithEmailAndPassword(auth, email, pass);
export const signUp = (email, pass) => createUserWithEmailAndPassword(auth, email, pass);
export const logOut = () => signOut(auth);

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
  const coll = collection(db, 'users', uid, 'tasks');
  let first = true;
  const unsub = onSnapshot(
    coll,
    (snap) => {
      onTasks(snap.docs.map((d) => d.data()), snap.metadata.fromCache, first);
      first = false;
      onState(snap.metadata.fromCache ? 'slow' : 'synced');
    },
    () => onState('error')
  );
  return {
    save: (t) => setDoc(doc(coll, t.id), t).catch(() => onState('error')),
    remove: (id) => deleteDoc(doc(coll, id)).catch(() => onState('error')),
    close: unsub,
  };
}
