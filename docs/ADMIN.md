# دليل التحكم بخادم صوتك (YourVoice)

كل ما تحتاجه لإدارة المنصة يومياً بعد النشر: التشغيل، الإيقاف، السجلات، الإحصاءات، النسخ الاحتياطي، التحديث، والأمان.

---

## 1) خريطة الخادم: أين يقع كل شيء

| المسار / العنصر | الوصف |
|---|---|
| `/opt/YourVoice` | مجلد الكود (المستودع) |
| `/opt/YourVoice/deploy` | كل ما يخص التشغيل |
| `deploy/.env` | أسرار المنصة (كلمات السر والمفاتيح) — صلاحيات 600 |
| `deploy/Caddyfile` · `livekit.yaml` · `turnserver.conf` | إعدادات مولّدة تلقائياً من القوالب |
| `deploy/backups/` | النسخ الاحتياطية لقاعدة البيانات |
| `deploy/yvctl` | أداة التحكم (كل الأوامر عبرها) |

حاويات المنصة الثمانية:

| الحاوية | الوظيفة |
|---|---|
| `gateway` | الواجهة البرمجية (REST + الإشارات اللحظية) |
| `postgres` | قاعدة البيانات (الحسابات، الرسائل، سجل المكالمات) |
| `redis` | الحضور (من متصل الآن) والجلسات |
| `minio` | تخزين الوسائط (صور/ملفات/صوتيات) |
| `livekit` | سيرفر الوسائط للغرف الجماعية |
| `coturn` | وسيط TURN لنجاح مكالمات 1:1 عبر الشبكات المقيّدة |
| `caddy` | الخادم الأمامي + شهادات HTTPS تلقائية |
| `minio-init` | يجهّز مساحة التخزين ثم يتوقف |

البيانات الفعلية محفوظة في ``volumes`` داخل Docker (لا تُحذف بـ `down`، لكن `down -v` يمسحها — تجنّب `-v`).

---

## 2) أوامر التحكم (من داخل `deploy/`)

| الأمر | الوظيفة |
|---|---|
| `./yvctl status` | حالة كل الخدمات |
| `./yvctl start` | بناء (إن لزم) وتشغيل كل شيء |
| `./yvctl stop` | إيقاف كل شيء (البيانات محفوظة) |
| `./yvctl restart` | إعادة تشغيل المنصة بالكامل |
| `./yvctl restart gateway` | إعادة تشغيل خدمة واحدة |
| `./yvctl logs gateway` | متابعة سجلات خدمة (postgres, redis, livekit, coturn, caddy, minio) |
| `./yvctl health` | فحص الصحة محلياً وعبر HTTPS |
| `./yvctl stats` | أرقام الاستخدام (حسابات، محادثات، رسائل، مكالمات) |
| `./yvctl users` | قائمة الحسابات |
| `./yvctl user-del <id>` | حذف حساب |
| `./yvctl backup` | نسخة احتياطية مضغوطة من قاعدة البيانات |
| `./yvctl restore <file>` | استعادة نسخة |
| `./yvctl update` | سحب آخر كود + إعادة البناء + إعادة النشر |
| `./yvctl rebuild` | إعادة بناء صورة الخلفية فقط |
| `./yvctl certs` | حالة شهادات HTTPS |
| `./yvctl admin-key` | طباعة مفتاح الإدارة |
| `./yvctl urls` | طباعة كل الروابط العامة |
| `./yvctl apk` | طباعة أمر بناء الـ APK مربوطاً بسيرفرك |
| `./yvctl psql` | دخول مباشر إلى قاعدة البيانات |
| `./yvctl redis` | دخول إلى Redis |
| `./yvctl shell gateway` | دخول إلى حاوية معيّنة |
| `./yvctl helper` | قائمة كل الأوامر |

---

## 3) التحكم عن بُعد: واجهة الإدارة (Admin API)

يمكنك إدارة الخادم من أي مكان دون SSH، باستخدام مفتاح الإدارة:

```bash
KEY=$(./yvctl admin-key)
API=https://api.example.com

# فحص سريع
curl -H "x-admin-key: $KEY" $API/api/admin/health

# إحصاءات المنصة
curl -H "x-admin-key: $KEY" $API/api/admin/stats
# {"users":12,"devices":15,"conversations":7,"messages":340,"calls":58,...}

# قائمة الحسابات (والبحث داخلها)
curl -H "x-admin-key: $KEY" "$API/api/admin/users?limit=100&q=example"

# تفاصيل حساب واحد
curl -H "x-admin-key: $KEY" $API/api/admin/users/<userId>

# حذف حساب (تُحذف محادثاته وسجل مكالماته تلقائياً)
curl -X DELETE -H "x-admin-key: $KEY" $API/api/admin/users/<userId>
```

> للحصول على `userId`: نفّذ `./yvctl users` أو افتح `psql` ونفّذ `SELECT id, email, display_name FROM "User";`

لتدوير مفتاح الإدارة: عدّل `ADMIN_API_KEY` في `deploy/.env` ثم `./yvctl restart gateway`.

---

## 4) النسخ الاحتياطي والاستعادة

```bash
# نسخة يدوية
./yvctl backup
# Wrote backups/db-20261212-031500.sql.gz (312.0K)

# نسخة يومية تلقائية (الساعة 3 فجراً)
crontab -e
# أضف السطر التالي:
0 3 * * * cd /opt/YourVoice/deploy && ./yvctl backup >> backups/cron.log 2>&1
```

الاستعادة (تستبدل المحتوى الحالي):

```bash
./yvctl restore backups/db-20261212-031500.sql.gz
```

احتفظ أيضاً بنسخة آمنة من `deploy/.env` (فيه المفاتيح). بدونها لن تفهم النسخة الاحتياطية على سيرفر جديد.

---

## 5) التحديث

| ماذا تريد تحديثه؟ | الأمر |
|---|---|
| الخادم/المنصة | `./yvctl update` (يسحب الكود، يعيد بناء الخلفية، يعيد النشر) |
| تطبيق الهاتف | أي تعديل على `apps/mobile` ← يبني GitHub APK جديداً في تبويب Actions ← حمّله من Releases |
| إعدادات الخادم (دومين/منافذ) | أعد تشغيل `./install.sh --domain … --email …` (يعيد استخدام الأسرار نفسها) |

> قبل أي `update` مهم: نفّذ `./yvctl backup`.

---

## 6) المراقبة اليومية

```bash
./yvctl status                 # هل كل شيء يعمل؟
./yvctl stats                  # أرقام المنصة
./yvctl logs gateway | tail -50
./yvctl health                 # استجابة الخلفية
 ./yvctl certs                  # هل الشهادات سليمة؟
df -h                          # مساحة القرص
docker system prune -f         # تنظيف الصور والحاويات القديمة (آمن)
```

متى تحتاج توسيع الخادم؟ إن رأيت `stats` ينمو بسرعة وتأخّراً في الردود، ارفع الرام/المعالج، ثم: `./yvctl restart`.

---

## 7) المنافذ المستخدمة (لإعداد المزوّد)

| المنفذ | البروتوكول | الاستخدام |
|---|---|---|
| 22 | TCP | SSH |
| 80 / 443 | TCP | موقع الـ API والوسائط + شهادات HTTPS |
| 3478 | TCP/UDP | TURN/STUN |
| 7881 | TCP | LiveKit (بديل TCP للغرف) |
| 50000–50100 | UDP | LiveKit (نقل الوسائط) |
| 49152–65535 | UDP | coturn (ترحيل الوسائط) |

---

## 8) الأمان — قائمة تحقق

* [ ] ملف `deploy/.env` بصلاحيات `600` ولا يُشارك ولا يُرفع إلى GitHub (مُستثنى في `.gitignore`).
* [ ] مفتاح الإدارة `ADMIN_API_KEY` لا يُرسل في محادثة أو بريد.
* [ ] ألغِ أي **مفتاح GitHub** (رمز وصول) شاركته مع أي مساعد آلي، وأنشئ مفتاحاً جديداً بصلاحيات المستودع فقط.
* [ ] حدّث النظام شهرياً: `apt-get update && apt-get upgrade -y`.
* [ ] أبقِ الجدار الناري (ufw) مفعّلاً؛ لا تفتح منافذ غير مذكورة.
* [ ] أضف نسخة احتياطية يومية + انسخ النسخة إلى مكان خارج السيرفر.
* [ ] للمستخدمين المخالفين: احذف حساباتهم عبر `user-del`.

---

## 9) واجهات المنصة (مرجع سريع)

| الواجهة | المسار |
|---|---|
| صحة الخلفية | `GET /api/health` |
| إنشاء حساب | `POST /api/auth/register` — `{ email, password, displayName }` |
| تسجيل الدخول | `POST /api/auth/login` — `{ email, password }` |
| جلب ملفي | `GET /api/users/me` |
| البحث عن شخص | `GET /api/users/search?q=` — بريد أو اسم مستخدم أو هاتف |
| محادثاتي | `GET /api/conversations` |
| رسائل محادثة | `GET /api/conversations/{id}/messages` |
| سجل المكالمات | `GET /api/calls` |
| رمز غرفة جماعية | `POST /api/livekit/token` — `{ roomName }` |
| رابط رفع وسائط | `POST /api/media/upload-url` |
| الإشارات اللحظية | Socket.IO على المسار `/rt` |
| الإدارة | `/api/admin/*` بترويسة `x-admin-key` |
