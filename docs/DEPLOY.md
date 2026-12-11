# دليل نشر صوتك (YourVoice) على خادم عام

هذا الدليل ينقلك من صفر إلى منصة تعمل على الإنترنت: مكالمات صوت وفيديو، غرف جماعية، ورسائل — بخادم خاص بك ودومين خاص بك.

---

## 1) ما تحتاجه

| المتطلب | التوصية |
|---|---|
| سيرفر (VPS) | Ubuntu 22.04 أو 24.04 · الرام 2 جيجا (4 أفضل) · معالج 1–2 نواة · قرص 20 جيجا |
| اسم نطاق | أي دومين تملكه وتستطيع تعديل إعدادات DNS له |
| وصول SSH | إلى السيرفر (عنوان IP + كلمة مرور أو مفتاح) |

أمثلة على مزوّدي السيرفرات (الأسعار التقريبية شهرياً):

| المزود | الخطة | السعر التقريبي |
|---|---|---|
| Hetzner | CX22 (2 vCPU / 4 GB) | ~€4 |
| Contabo | VPS S (4 vCPU / 8 GB) | ~€5 |
| DigitalOcean | Basic Droplet (1 vCPU / 2 GB) | ~$6 |
| Vultr | Cloud Compute | ~$6 |

---

## 2) جهّز اسم النطاق (DNS)

في لوحة تحكم الدومين أضف **ثلاثة سجلات A** تشير كلها إلى عنوان IP الخاص بالسيرفر:

| النوع | الاسم | القيمة |
|---|---|---|
| A | `api` | `عنوان-IP-سيرفرك` |
| A | `livekit` | `عنوان-IP-سيرفرك` |
| A | `files` | `عنوان-IP-سيرفرك` |

> انتظر 5–30 دقيقة بعد الإضافة. يمكنك التأكد عبر: `dig +short api.example.com`

---

## 3) انقل الكود إلى السيرفر

```bash
ssh root@عنوان-IP-سيرفرك

apt-get update && apt-get install -y git

git clone https://github.com/GoldYemen/YourVoice.git /opt/YourVoice
cd /opt/YourVoice/deploy
```

---

## 4) أمر واحد يشغّل كل شيء

```bash
./install.sh --domain example.com --email you@example.com
```

استبدل `example.com` بدومينك، و`you@example.com` بريدك (يُستخدم لإصدار شهادة HTTPS المجانية).

ماذا يفعل هذا الأمر تلقائياً؟

| الخطوة | التفصيل |
|---|---|
| تثبيت Docker | إن لم يكن موجوداً |
| توليد كلمات السر والمفاتيح | تُكتب في `deploy/.env` بصلاحيات 600 |
| بناء ملفات الإعداد | Caddyfile · livekit.yaml · turnserver.conf |
| فتح المنافذ في الجدار الناري | 22, 80, 443, 3478, 7881, 50000-50100/udp, 49152-65535/udp |
| بناء صورة الخلفية وتشغيل المنصة | gateway · postgres · redis · minio · livekit · coturn · caddy |

> إن كان السيرفر خلف NAT أو بجدار ناري خارجي مغلق، أضف `--ip عنوان-IP-العام`، وأنشئ قواعد المنافذ أعلاه في لوحة مزوّد السيرفر أيضاً.

---

## 5) تأكد أن كل شيء يعمل

```bash
cd /opt/YourVoice/deploy
./yvctl status      # حالة كل خدمة
./yvctl health      # فحص الصحة محلياً وعبر HTTPS
./yvctl urls        # طباعة كل الروابط العامة
```

فحص سريع بدون أدوات:

```bash
curl https://api.example.com/api/health
# {"ok":true,"service":"yourvoice-gateway","at":"..."}
```

---

## 6) اربط التطبيق بالخادم

### الطريقة الأسهل (تلقائية عبر GitHub)

1. افتح المستودع → **Settings** → **Secrets and variables** → **Actions** → تبويب **Variables**.
2. أضف المتغيرات (New repository variable):

| الاسم | القيمة |
|---|---|
| `API_BASE_URL` | `https://api.example.com` |
| `LIVEKIT_URL` | `wss://livekit.example.com` |
| `TURN_URL` | `turn:example.com:3478` |
| `TURN_USERNAME` | القيمة من `deploy/.env` (المفتاح `TURN_USERNAME`) |
| `TURN_CREDENTIAL` | القيمة من `deploy/.env` (المفتاح `TURN_CREDENTIAL`) |

3. افتح **Actions** → **Build Android APK** → **Run workflow**.
4. حمّل الـ APK من صفحة **Releases** (وسم `apk-…`).

بعد إضافة المتغيرات، أي تعديل على `apps/mobile` ينتج APK جديداً مربوطاً بسيرفرك تلقائياً.

### الطريقة اليدوية (بناء محلي)

```bash
cd apps/mobile
flutter build apk --release \
  --dart-define=API_BASE_URL=https://api.example.com \
  --dart-define=LIVEKIT_URL=wss://livekit.example.com \
  --dart-define=TURN_URL=turn:example.com:3478 \
  --dart-define=TURN_USERNAME=المستخدم \
  --dart-define=TURN_CREDENTIAL=كلمة-السر
```

> يمكنك أيضاً أن تطبع الأمر جاهزاً من السيرفر: `./yvctl apk`

---

## 7) أول تجربة

1. ثبّت الـ APK على هاتفين.
2. افتح التطبيق → **إنشاء حساب** (بريد إلكتروني + كلمة مرور 8 أحرف على الأقل).
3. في الهاتف الثاني أنشئ حساباً آخر.
4. من الأول: زر ➕ → اكتب **بريد أو اسم المستخدم** للثاني → اختر «مكالمة صوتية».
5. يجب أن يرن الهاتف الثاني ویظهر شاشة المكالمة الواردة.

---

## 8) حل المشاكل الشائعة

| المشكلة | السبب الأكثر احتمالاً | الحل |
|---|---|---|
| `curl: (60) SSL certificate problem` | DNS لم ينتشر بعد أو المنفذ 80 مغلق | انتظر 15 دقيقة · تأكد أن المنفذ 80 مفتوح · `./yvctl certs` |
| المكالمات لا تتصل (لا رنين) | المنافذ UDP مغلقة على مستوى مزوّد السيرفر | افتح `3478`، `50000-50100/udp`، `49152-65535/udp` في لوحة المزوّد |
| الصوت يصل أحدهما فقط | الحاجة إلى TURN | أضف متغيرات `TURN_*` وأعد بناء الـ APK |
| الغرف الجماعية لا تنضم | LiveKit لم يكتشف الـ IP العام | أضف `--ip عنوان-IP-العام` ثم أعد تشغيل السيرفر |
| «Cannot reach the server» في التطبيق | الـ APK لم يُبنى بعنوان السيرفر | أضف متغير `API_BASE_URL` وأعد البناء |
| الخلفية لا تقلع | قاعدة البيانات متأخرة عن الاشتعال | `./yvctl logs gateway` — الانتظار مدمج تلقائياً |

---

## 9) بدائل بدون سيرفر خاص

إن لم ترغب في إدارة سيرفر:

* **الخلفية:** Railway أو Render — يبنيان من مستودع GitHub ويمنحان رابطاً عاماً HTTPS تلقائياً (تحتاج Postgres و Redis كخدمات مُدارة).
* **الغرف الجماعية:** LiveKit Cloud — خطة مجانية بحد دقائق شهري، وتوفّر TURN مدمج.
* **التخزين:** Cloudflare R2 أو Backblaze B2 بدلاً من MinIO.

هذه الطريقة أرخص في البداية لكن أقل مرونة في التحكم، وبديل الـ SFU/TURN يحتاج تعديل متغيرات البيئة فقط.
