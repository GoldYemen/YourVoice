# YourVoice Gateway

خدمة الخلفية: واجهات REST + قناة إشارات لحظية (Socket.IO) + الرسائل + الوسائط + الإشعارات + رموز الغرف.

## التشغيل

```bash
npm install
cp ../../.env.example ../../.env   # إن لم يكن موجوداً
npx prisma migrate dev --name init
npm run start:dev
```

يستمع افتراضياً على `http://localhost:3000` مع بادئة `/api`، وقناة الإشارات على مسار `/rt`.

## نقاط النهاية (REST)

| النقطة | الوصف |
|---|---|
| `POST /api/auth/otp/request` | طلب رمز تحقق لرقم الهاتف (يُعاد في وضع التطوير) |
| `POST /api/auth/otp/verify` | التحقق من الرمز وإصدار الجلسة |
| `POST /api/auth/refresh` | تجديد رمز الوصول |
| `GET  /api/users/me` · `PATCH /api/users/me` | الملف الشخصي |
| `GET  /api/users/search?phone=` | البحث عن مستخدم |
| `POST /api/users/devices` | تسجيل الجهاز ورمز الإشعارات |
| `GET  /api/conversations` | قائمة المحادثات |
| `POST /api/conversations/direct` | بدء محادثة فردية |
| `GET/POST /api/conversations/:id/messages` | قراءة/إرسال رسالة |
| `GET  /api/calls` | سجل المكالمات |
| `POST /api/livekit/token` | رمز الانضمام لغرفة جماعية |
| `POST /api/media/upload-url` | رابط رفع موقّت للوسائط |

## أحداث القناة اللحظية (Socket.IO، مسار `/rt`)

**من العميل إلى السيرفر:** `chat:send`, `chat:read`, `typing`, `call:invite`, `call:accept`, `call:reject`, `call:cancel`, `call:end`, `webrtc:offer`, `webrtc:answer`, `webrtc:ice`

**من السيرفر إلى العميل:** `presence:update`, `chat:new`, `chat:read`, `typing`, `call:incoming`, `call:accepted`, `call:rejected`, `call:cancelled`, `call:ended`, `webrtc:offer`, `webrtc:answer`, `webrtc:ice`
