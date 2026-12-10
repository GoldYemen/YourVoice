# صوتك · Sotak (النسخة الأصلية - Wi-Fi Direct)

مكالمات صوتية مباشرة بين جهازَي أندرويد عبر **Wi-Fi Direct** — بدون إنترنت، وبدون سيرفر، وبدون أي حساب.

> هذه هي النسخة الأصلية من التطبيق، محفوظة هنا للرجوع إليها وللاستفادة من محرّك الصوت عالي الجودة (C++/Opus) كوضع احتياطي يعمل دون إنترنت. المنصة الجديدة عبر الإنترنت موجودة في جذر المستودع تحت `apps/` و`services/`.

## التقنيات

Kotlin · Jetpack Compose · Wi-Fi Direct (WifiP2pManager) · C++ / NDK · Opus · UDP · Foreground Service

## كيف يعمل؟

```
┌───────────────── جهاز (Group Owner / مستضيف) ─────────────────┐
│  الميكروفون ▶ AudioRecord ▶ [C++ Opus Encoder] ▶ UDP Packet ─┐ │
│  السماعة ◀ AudioTrack ◀ [C++ Jitter Buffer + Opus Decoder] ◀─┘ │
│               TCP Control (8988): RING / ACCEPT / DECLINE      │
└────────────────────────────────────────────────────────────────┘
        ▲   رابط Wi-Fi Direct مباشر   ▼
┌───────────────── جهاز (Client / زائر) ───────────────────────┐
│        نفس المسار: التقاط ▶ ترميز ▶ إرسال ▶ استقبال ▶ تشغيل   │
└───────────────────────────────────────────────────────────────┘
```

## المكوّنات الأساسية

| المكوّن | الدور |
|---|---|
| `CallCoordinator` | عقل التطبيق: Wi-Fi Direct + الإشارات + الصوت + الرنين |
| `CallChannel` | مصافحة RING/ACCEPT/DECLINE على TCP + نقل الصوت على UDP |
| `CallSession` | محرّك الصوت (التقاط ← ترميز ← إرسال / استقبال ← فك ترميز ← تشغيل) |
| `Ringer` | نغمة رنين النظام + اهتزاز |
| `IncomingCallNotifier` | إشعار ملء الشاشة + أزرار رد/رفض |
| `SotakService` | خدمة أمامية تُبقي التطبيق جاهزاً لاستقبال المكالمات |

## التشغيل والبناء

المتطلبات: Android Studio Ladybug أو أحدث، Android SDK 34+، NDK، CMake 3.22.1، واتصال إنترنت مرة واحدة أثناء البناء (لجلب Opus عبر CMake).

```bash
# من داخل هذا المجلد
gradle wrapper --gradle-version 8.7
./gradlew assembleDebug         # نسخة تجريبية
./gradlew assembleRelease       # نسخة مُصغَّرة (تحتاج توقيع)
```

## الأذونات

`RECORD_AUDIO` · `ACCESS_FINE_LOCATION` · `NEARBY_WIFI_DEVICES` (أندرويد 13+) · `POST_NOTIFICATIONS` (أندرويد 13+) · `VIBRATE` · `USE_FULL_SCREEN_INTENT` · `FOREGROUND_SERVICE*`
