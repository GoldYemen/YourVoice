# YourVoice Mobile (Flutter)

تطبيق واحد يعمل على أندرويد وآيفون والويب وسطح المكتب.

## التشغيل

```bash
flutter pub get
flutter create .            # يولّد مجلدات المنصات الرسمية للمرة الأولى
flutter run -d chrome      # أو -d android
```

اضبط عنوان الخلفية حسب الجهاز:

```bash
flutter run --dart-define=API_BASE_URL=http://192.168.1.20:3000
```

> محاكي أندرويد يصل إلى جهاز المضيف عبر `http://10.0.2.2:3000` (القيمة الافتراضية في `lib/core/config.dart`).

## الأذونات المطلوبة

بعد `flutter create .` أضف الأذونات التالية (خدماتها تُدار عبر ملفات المنصات):

- **الميكروفون والكاميرا**: للمكالمات الصوتية والمرئية (Android: `RECORD_AUDIO`, `CAMERA`؛ iOS: `NSMicrophoneUsageDescription`, `NSCameraUsageDescription`).
- **الإشعارات**: للمكالمات الواردة (iOS: `NSUserNotificationUsageDescription` عبر CallKit).
- **الشبكة**: للاتصال بالخلفية وLiveKit وcoturn.

## البنية

```
lib/
├── main.dart                  # التهيئة + مزوّدات الحالة
├── app.dart                   # التنقّل + طبقة واجهة المكالمة
├── core/
│   ├── config.dart            # عناوين الخدمات (dart-define)
│   ├── protocol.dart          # أسماء الأحداث (مرآة packages/protocol)
│   ├── api_client.dart        # REST
│   ├── auth_store.dart        # تخزين الرموز الآمن
│   └── socket_service.dart    # قناة الإشارات اللحظية
├── state/app_state.dart       # المصادقة + المحادثات + الحضور
└── features/
    ├── auth/                  # تسجيل الدخول بالرمز
    ├── home/                  # المحادثات + السجل + الغرف
    ├── chat/                  # شاشة المحادثة
    ├── call/                  # خدمة المكالمة + شاشات الرنين/المكالمة
    └── rooms/                 # الغرف الجماعية (LiveKit)
```
