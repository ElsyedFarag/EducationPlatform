# نشر نبراس على MonsterASP.NET

الفكرة: موقع واحد على نفس النطاق؛ الـ API يخدم الواجهة أيضاً (فيعمل الدخول والكوكي دون إعدادات CORS).

## 1) على لوحة MonsterASP
1. أنشئ **Website** (اختر .NET 10) ثم **Database** من نوع SQL Server. دوّن: اسم السيرفر، اسم القاعدة، المستخدم، كلمة المرور.
2. فعّل **HTTPS / SSL** للنطاق (Let's Encrypt) من صفحة الموقع.
3. من صفحة الموقع احصل على بيانات **FTP** أو ملف **Publish profile** (Web Deploy).

## 2) جهّز الإعدادات (على جهازك)
انسخ `src/EducationPlatform.API/appsettings.Production.example.json` إلى `appsettings.Production.json` واملأه:
- `ConnectionStrings:Default` من بيانات القاعدة.
- `Jwt:Key` نص عشوائي طويل (48 حرفاً فأكثر) لا يعرفه أحد.
- `App:BaseUrl` عنوان موقعك بـ https.
- `SeedTeacher` بريدك وكلمة مرور قوية (تُنشأ حسابك بها أول مرة).
- لا ترفع هذا الملف إلى GitHub.

## 3) ابنِ وانشر
في PowerShell من جذر المشروع: `.\deploy\publish-monsterasp.ps1`
ينتج مجلد `deploy\publish` فيه الـ API والواجهة معاً.

## 4) ارفع الملفات
- ارفع **محتويات** `deploy\publish` إلى مجلد الموقع (غالباً `wwwroot` الخاص بالاستضافة) عبر FTP/SFTP أو Web Deploy من Visual Studio.
- ضع `appsettings.Production.json` بجانب الملفات على السيرفر.
- في المرات القادمة **لا تحذف** مجلد `App_Data` (فيه الإيصالات والملفات المرفوعة) ولا `appsettings.Production.json`. في Web Deploy فعّل «Leave extra files / لا تحذف الملفات الإضافية».

## 5) قاعدة البيانات
`Database:MigrateOnStartup=true` يجعل الموقع ينشئ الجداول ويطبّق التحديثات تلقائياً عند التشغيل. يلزم أن تكون الـ migrations مولّدة في المشروع (AddSiteProfile، AddChat، AddCheckInAndRecording، AddRefreshTokenRotatedAt وما قبلها).

## 6) تحقق
- افتح `https://موقعك/api/health` ← يجب أن يرجع `{"status":"ok"}`.
- افتح الموقع وسجّل الدخول بحساب المدرس، ثم أعد تحميل الصفحة (يجب أن تبقى داخلاً).
- جرّب إرسال رسالة بين حسابين: تصل لحظياً إن كان WebSocket شغّالاً (وإلا يعمل التحديث الدوري تلقائياً).

## ملاحظات مهمة
- أرسل البريد بكلمة مرور تطبيق (App Password) في `Email` على السيرفر فقط.
- خذ نسخة احتياطية دورية لقاعدة البيانات ولمجلد `App_Data`.
- الخطة المجانية لها حدود (مساحة، مدة تشغيل، تنام عند الخمول)؛ للاستخدام الفعلي مع طلاب اختر خطة مدفوعة.

## Logs and backups (v33)

- Application logs are written to `App_Data/logs/` next to the site (one file per day, 30 days kept). Download them from the file manager when something goes wrong.
- `App_Data` also holds the uploaded files. Back it up together with the database, and never overwrite it when you re-upload the site.

## تنبيهات الجوال (Web Push)

1. ولّد مفاتيح الخادم مرة واحدة من مجلد المشروع:
   `dotnet run --project src/EducationPlatform.API -- --generate-vapid-keys`
2. ضع القيم في إعدادات الخادم (متغيرات بيئة أو user-secrets — المفتاح الخاص سري ولا يوضع في ملف يُرفع):
   - `Push__PublicKey` = المفتاح العام
   - `Push__PrivateKey` = المفتاح الخاص
   - `Push__Subject` = `mailto:بريدك@example.com`
3. نفّذ migration للجدول الجديد (PushDevices) ثم أعد النشر.
4. يفعّل كل مستخدم التنبيهات من «ملفي الشخصي» أو صفحة الإشعارات. على الآيفون يجب إضافة الموقع للشاشة الرئيسية أولاً.
