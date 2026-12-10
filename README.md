# صوتك · YourVoice

منصة اتصالات كاملة متعددة المنصات: **مكالمات فردية** (صوت وفيديو) مع رنين حقيقي، **غرف جماعية**، و**رسائل ووسائط** — تعمل عبر الإنترنت على أندرويد وآيفون والكمبيوتر والويب.

> هذا المستودع يدمج النسخة الأصلية من التطبيق (المكالمات الصوتية عبر Wi-Fi Direct) داخل مجلد `legacy/`، ويضيف المنصة الجديدة في `apps/` و`services/` و`infra/`.

---

## لمحة سريعة

| القدرة | الحالة |
|---|---|
| مكالمات صوتية فردية (1:1) مع رنين | ✅ عبر الإنترنت (WebRTC) |
| مكالمات فيديو فردية | ✅ |
| غرف جماعية (عدة مشاركين) | ✅ عبر LiveKit (SFU) |
| رسائل نصية + وسائط | ✅ (نص، صور، ملفات، رسائل صوتية) |
| كل المنصات (أندرويد/آيفون/كمبيوتر/ويب) | ✅ عبر Flutter |
| العمل بدون إنترنت (Wi-Fi Direct) | ♻️ محفوظ في `legacy/` كوضع احتياطي |

---

## التقنيات

| الطبقة | التقنية |
|---|---|
| تطبيق العميل | Flutter + Dart (أندرويد، iOS، Web، Windows/macOS/Linux) |
| مكالمات 1:1 | WebRTC (`flutter_webrtc`) |
| غرف جماعية | LiveKit (سيرفر وسائط SFU مفتوح المصدر) |
| الخلفية (API + إشارات + رسائل) | NestJS + TypeScript (REST + Socket.IO) |
| قاعدة البيانات | PostgreSQL (Prisma) |
| الحضور والتخزين اللحظي | Redis |
| تخزين الوسائط | S3 متوافق (MinIO محلياً / AWS S3 إنتاجاً) |
| الإشعارات | Firebase Cloud Messaging (FCM) + APNs |
| اختراق الشبكات | coturn (STUN/TURN) |

---

## بنية المستودع

```
yourvoice/
├── apps/
│   └── mobile/            # تطبيق Flutter لكل المنصات
├── services/
│   └── gateway/           # NestJS: API + إشارات لحظية + رسائل + وسائط + إشعارات
├── packages/
│   └── protocol/          # أنواع الرسائل والأحداث المشتركة
├── infra/
│   ├── livekit/           # إعداد سيرفر الوسائط
│   ├── coturn/            # إعداد STUN/TURN
│   └── docker-compose.yml # (في الجذر)
├── legacy/
│   └── android-wifidirect/  # التطبيق الأصلي (Kotlin + C++/Opus)
└── docker-compose.yml
```

---

## التشغيل السريع

### 1) تشغيل الخدمات المساندة (قاعدة البيانات، Redis، التخزين، الوسائط، TURN)

```bash
cp .env.example .env
docker compose up -d
```

### 2) تشغيل خدمة الخلفية

```bash
cd services/gateway
npm install
npx prisma migrate dev --name init   # ينشئ الجداول
npm run start:dev                    # http://localhost:3000/api
```

### 3) تشغيل تطبيق الجوال

```bash
cd apps/mobile
flutter pub get
flutter create .                     # يولّد مجلدات المنصات (android/ios/web/...)
flutter run                           # أو: flutter run -d chrome
```

---

## كيف تعمل المكالمة الفردية مع الرنين؟

```
المتّصل                         السيرفر                         المستقبِل
   │  call:invite ──────────────▶  │
   │                               │  call:incoming ───────────▶  (يرن + إشعار)
   │                               │  ◀────────────── call:accept
   │  ◀───────────── call:accepted │
   │  webrtc:offer ─────────────▶  │ ── webrtc:offer ──────────▶
   │  ◀──────────── webrtc:answer  │ ◀────────── webrtc:answer
   │  webrtc:ice  ◀─────────────▶ │ ◀─────────── webrtc:ice
   │            ═══ تدفّق الصوت/الفيديو المباشر (WebRTC) ═══
```

إذا تعذّر الاتصال المباشر بسبب الشبكة، يمرّ الطرفان عبر **coturn**. وإذا كان التطبيق مغلقاً، يُرسل إشعار دفع (FCM/APNs) لإيقاظه للمكالمة.

---

## الغرف الجماعية

```
المشاركون ──(WebRTC)──▶ LiveKit SFU ──(WebRTC)──▶ بقية المشاركين
```

بدل أن يتصل كل مشارك بالآخر مباشرةً، يمرّ الجميع عبر سيرفر الوسائط الذي يوزّع التدفّقات بكفاءة، ما يسمح بعشرات المشاركين في غرفة واحدة مع كتم، وإظهار المتحدث، ومشاركة الشاشة.

---

## الوثائق

- `docs/ARCHITECTURE.md` — المخطط المعماري الكامل وخارطة الطريق.
- `services/gateway/README.md` — تشغيل الخلفية ونقاط النهاية.
- `apps/mobile/README.md` — تشغيل التطبيق والأذونات المطلوبة.
- `legacy/android-wifidirect/README.md` — التطبيق الأصلي (Wi-Fi Direct).

---

## الترخيص

قالب تعليمي/عملي. مكتبة Opus المستخدمة في `legacy/` تخضع لترخيص BSD الخاص بها.
