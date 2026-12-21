# تطبيق قائمة المهام

نسخة أندرويد (APK) + نسخة ويندوز (.exe) + ويب، والمهام بتتزامن بينهم عن طريق Firebase.

## 1) إعداد Firebase (مرة واحدة)
1. https://console.firebase.google.com ← Add project.
2. Build ← **Authentication** ← Get started ← فعّل **Email/Password**.
3. Build ← **Firestore Database** ← Create database (production mode)، وفي تبويب Rules الصق:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid}/tasks/{id} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
4. Project settings ← Your apps ← أضف **Web app** ← انسخ `firebaseConfig` والصقه في `todo-app/firebaseConfig.js`.

## 2) تشغيل للتجربة
```bash
cd todo-app && npm install && npx expo start
```

## 3) بناء الملفات الجاهزة (GitHub Actions)
من تبويب **Actions** في الريبو شغّل:
- **Build Android APK** ← نزّل `todo-android-apk` ← ثبّت الـ APK على الأندرويد.
- **Build Windows app** ← نزّل `todo-windows-installer` ← شغّل الـ .exe.

سجّل دخول بنفس الإيميل في الاتنين والمهام هتتزامن.

## إضافة مهام من Claude (صندوق الوارد)
النسخة الويب على claude.ai بتقرأ المجموعة `inbox` في قاعدة بيانات الصفحة. أي مستند يتكتب فيها بيتحول لمهمة عادية في قائمتك لما تفتح الصفحة، وبعدين بيتمسح من الصندوق.

حقول المستند (كلها اختيارية ما عدا `title`):
`title`, `priority` (high/mid/low), `due` ("2026-12-25"), `time` ("17:30" ومحتاج due),
`notes`, `remindMin` (عدد دقايق قبل الميعاد، ومحتاج time), `remindAt` ("2026-12-25T09:00"),
`repeat` ({type:"daily"} أو {type:"weekly",days:[6,0]} أو {type:"monthly",day:15}).
مفيش تنبيه غير لو `remindMin` أو `remindAt` اتحددوا.
