# بصمة إنجاز | بوابة التميز المدرسي — ثانوية الفضيلة الأولى (بنين)

بوابة رقمية لتوثيق شواهد مؤشرات التقويم المدرسي والمبادرات المدرسية، مع بوابة المعلمين، ملفات الإنجاز، شهادات الشكر برمز QR، والربط السحابي المباشر مع Google Drive و Google Sheets لكل مستخدم بحسابه الخاص.

## التشغيل المحلي

```bash
npm install
npm run dev
```

## النشر من GitHub والسماح لأي مستخدم بالربط بحسابه الشخصي (Google Drive & Sheets)

لكي يتمكن **أي مستخدم** (مدير أو وكيل أو معلم) من تسجيل الدخول بحسابه الشخصي على Google وتهيئة مجلد Google Drive وجدول Google Sheets الخاص به دون خطأ `403: access_denied`:

1. **ربط مشروعك الشخصي في Google Cloud / Firebase (مثل `teatcher2`):**
   - افتح [Firebase Console](https://console.firebase.google.com/) وأضف مشروعك (`teatcher2`)، ثم فعّل **Authentication ← Sign-in method ← Google**.
   - من **Project Settings ← Your apps (Web)** انسخ قيم التهيئة وضعها في متغيرات البيئة (في Vercel أو Netlify أو ملف `.env`):
     - `VITE_FIREBASE_API_KEY`
     - `VITE_FIREBASE_AUTH_DOMAIN`
     - `VITE_FIREBASE_PROJECT_ID`
     - `VITE_FIREBASE_STORAGE_BUCKET`
     - `VITE_FIREBASE_MESSAGING_SENDER_ID`
     - `VITE_FIREBASE_APP_ID`
   - في **Authentication ← Settings ← Authorized domains** أضف نطاق الموقع المنشور (مثل `your-app.vercel.app`).

2. **تفعيل واجهات Drive و Sheets ونشر شاشة الموافقة:**
   - في Google Cloud Console لمشروع `teatcher2` فعّل **Google Drive API** و **Google Sheets API**.
   - افتح **Google Auth Platform ← Audience (الجمهور)** واضغط **Publish app (نشر التطبيق)** للخروج من وضع الاختبار، ليسمح Google لأي بريد إلكتروني بتسجيل الدخول وربط Drive وSheets بحسابه الخاص.
