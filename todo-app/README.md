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
