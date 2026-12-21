// مزامنة المهام بين الأجهزة (النسخة الويب فقط).
// بتشتغل لما الصفحة تتفتح من claude.ai: المهام بتتحفظ على حسابك الخاص وتظهر على أي جهاز تفتح منه.
// على تطبيق الموبايل الأصلي (Expo Go) مفيش مزامنة، وبيحفظ على الجهاز بس.
import { Platform } from 'react-native';

import { connectFirebase } from './firebaseSync';

export async function connectSync(onTasks, onState, uid) {
  if (uid) return connectFirebase(uid, onTasks, onState);
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.claude?.use) {
    return null;
  }
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const id = user ? await user.id() : null;
    if (!db || !id) return null;
    const coll = db.collection('data/users/' + id);
    let first = true;
    const timer = setTimeout(() => onState('slow'), 10000);
    const unsub = coll.onSnapshot(
      (snap) => {
        if (!snap.metadata.fromCache) clearTimeout(timer);
        onTasks(snap.docs.map((d) => d.data()), snap.metadata.fromCache, first);
        first = false;
        if (!snap.metadata.fromCache) onState('synced');
      },
      () => onState('error')
    );
    return {
      save: (t) => coll.doc(t.id).set(t).catch(() => onState('error')),
      remove: (id2) => coll.doc(id2).delete().catch(() => onState('error')),
      close: () => { clearTimeout(timer); unsub(); },
    };
  } catch (e) {
    return null;
  }
}
