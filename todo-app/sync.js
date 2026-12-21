// مزامنة المهام بين الأجهزة (النسخة الويب فقط).
// بتشتغل لما الصفحة تتفتح من claude.ai: المهام بتتحفظ على حسابك الخاص وتظهر على أي جهاز تفتح منه.
// على تطبيق الموبايل الأصلي (Expo Go) مفيش مزامنة، وبيحفظ على الجهاز بس.
import { Platform } from 'react-native';

import { connectFirebase } from './firebaseSync';

export async function connectSync(onTasks, onState, uid, onInbox) {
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
    // صندوق وارد: مهام بتتحط من برّه، الصفحة بتنقلها لمهامك وتمسحها من الصندوق
    const inbox = db.collection('inbox');
    const unsubInbox = inbox.onSnapshot(
      (snap) =>
        snap.docs.forEach((d) =>
          onInbox && onInbox(d.data(), d.id, () => inbox.doc(d.id).delete().catch(() => {}), (t) => coll.doc(t.id).set(t))
        ),
      () => {}
    );
    return {
      save: (t) => coll.doc(t.id).set(t).catch(() => onState('error')),
      remove: (id2) => coll.doc(id2).delete().catch(() => onState('error')),
      close: () => { clearTimeout(timer); unsub(); unsubInbox(); },
    };
  } catch (e) {
    return null;
  }
}
