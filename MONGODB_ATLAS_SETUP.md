# 🚀 دليل إعداد MongoDB Atlas (Cloud Database)

## 📋 المحتويات
1. [إنشاء حساب مجاني](#1-إنشاء-حساب-مجاني)
2. [إنشاء Cluster](#2-إنشاء-cluster)
3. [إعداد الأمان](#3-إعداد-الأمان)
4. [الحصول على Connection String](#4-الحصول-على-connection-string)
5. [ربط التطبيق](#5-ربط-التطبيق)
6. [تفعيل المزامنة التلقائية](#6-تفعيل-المزامنة-التلقائية)

---

## 1️⃣ إنشاء حساب مجاني

### الخطوات:
1. اذهب إلى: **https://cloud.mongodb.com**
2. اضغط على **"Try Free"** أو **"Sign Up"**
3. سجل باستخدام:
   - ✅ البريد الإلكتروني
   - ✅ Google Account
   - ✅ GitHub Account
4. أكمل التسجيل

---

## 2️⃣ إنشاء Cluster

### الخطوات:
1. بعد تسجيل الدخول، اضغط **"Build a Database"**
2. اختر **"M0 FREE"** (512 MB مجاناً)
3. اختر المنطقة الأقرب لك:
   - 🌍 **Europe** → `eu-central-1` (Frankfurt)
   - 🌍 **Middle East** → `eu-west-1` (Ireland)
   - 🌍 **Asia** → `ap-south-1` (Mumbai)
4. اسم الـ Cluster: `sahara-cluster` (أو أي اسم تريده)
5. اضغط **"Create Cluster"**

⏱️ **الانتظار:** سيستغرق إنشاء الـ Cluster حوالي 1-3 دقائق

---

## 3️⃣ إعداد الأمان

### أ) إنشاء Database User

1. في صفحة **"Security Quickstart"**:
   - **Username:** `sahara_admin` (أو أي اسم)
   - **Password:** اختر كلمة مرور قوية (احفظها!)
   - اضغط **"Create User"**

> ⚠️ **مهم جداً:** احفظ Username و Password في مكان آمن!

### ب) إضافة IP Address

1. في نفس الصفحة:
   - اختر **"Add My Current IP Address"**
   - أو اختر **"Allow Access from Anywhere"** (0.0.0.0/0)
     - ⚠️ هذا الخيار أسهل ولكن أقل أماناً
2. اضغط **"Finish and Close"**

---

## 4️⃣ الحصول على Connection String

### الخطوات:
1. في صفحة الـ Cluster، اضغط **"Connect"**
2. اختر **"Connect your application"**
3. اختر:
   - **Driver:** `Node.js`
   - **Version:** `5.5 or later`
4. انسخ الـ **Connection String**:
   ```
   mongodb+srv://sahara_admin:<password>@sahara-cluster.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
5. **استبدل `<password>` بكلمة المرور الحقيقية!**

### مثال نهائي:
```
mongodb+srv://sahara_admin:MyPassword123@sahara-cluster.abc123.mongodb.net/sahara_db?retryWrites=true&w=majority
```

> 📝 **ملاحظة:** أضف `/sahara_db` قبل `?retryWrites` لتحديد اسم قاعدة البيانات

---

## 5️⃣ ربط التطبيق

### الطريقة 1: استخدام Atlas كقاعدة بيانات رئيسية

1. افتح ملف `.env`:
   ```bash
   nano /Users/gh/Downloads/sahara1/sahara_dashboard/.env
   ```

2. استبدل `MONGO_URI`:
   ```bash
   MONGO_URI=mongodb+srv://sahara_admin:MyPassword123@sahara-cluster.abc123.mongodb.net/sahara_db?retryWrites=true&w=majority
   ```

3. احفظ الملف واخرج

4. أعد تشغيل السيرفر:
   ```bash
   cd /Users/gh/Downloads/sahara1/sahara_dashboard
   npm run dev:all
   ```

5. تحقق من الاتصال في الـ Console:
   ```
   ✅ Connected to MongoDB (Atlas Cloud)
   🗜️  Compression enabled: zstd,zlib,snappy
   ```

---

### الطريقة 2: استخدام Hybrid Sync (الأفضل!)

1. افتح ملف `.env`:
   ```bash
   nano /Users/gh/Downloads/sahara1/sahara_dashboard/.env
   ```

2. أبقِ `MONGO_URI` على Local:
   ```bash
   MONGO_URI=mongodb://localhost:27017/sahara_db
   ```

3. أضف `MONGO_ATLAS_URI`:
   ```bash
   MONGO_ATLAS_URI=mongodb+srv://sahara_admin:MyPassword123@sahara-cluster.abc123.mongodb.net/sahara_db?retryWrites=true&w=majority
   ```

4. فعّل المزامنة:
   ```bash
   ENABLE_CLOUD_SYNC=true
   SYNC_INTERVAL_HOURS=1
   CLOUD_RETENTION_DAYS=7
   ```

5. احفظ واخرج

---

## 6️⃣ تفعيل المزامنة التلقائية

### التحقق من عمل المزامنة:

1. شغّل السيرفر:
   ```bash
   cd /Users/gh/Downloads/sahara1/sahara_dashboard
   npm run dev:all
   ```

2. راقب الـ Console:
   ```
   ✅ Connected to MongoDB (Local)
   🗜️  Compression enabled: zstd,zlib,snappy
   ✅ Local MongoDB connected
   ☁️  Cloud MongoDB (Atlas) connected
   🔄 Auto-sync enabled: Every 1 hour(s)
   ☁️  Cloud retention: 7 days
   
   🔄 Starting Hybrid Sync...
   ✅ Synced 5 farms to Cloud
   ✅ Synced 1234 history records to Cloud (last 7 days)
   ✅ Synced 23 alarms to Cloud (last 30 days)
   ✅ Sync completed in 2.34s
   ```

---

## 🧪 اختبار المزامنة اليدوية

### من Terminal:
```bash
curl -X POST http://localhost:3009/api/sync/trigger
```

### من المتصفح:
افتح: **http://localhost:3009/api/sync/stats**

ستحصل على:
```json
{
  "local": {
    "farms": 5,
    "history": 15234,
    "alarms": 123
  },
  "cloud": {
    "farms": 5,
    "history": 1234,
    "alarms": 23
  }
}
```

---

## 📊 فهم النظام

### كيف يعمل Hybrid Sync؟

```
┌─────────────────────────────────────────────────┐
│  جهازك (Local)                                  │
│  ┌──────────────────────────────────┐           │
│  │  MongoDB Local                   │           │
│  │  - كل البيانات (6 أشهر)         │           │
│  │  - 15,234 سجل تاريخي             │           │
│  └──────────┬───────────────────────┘           │
│             │                                    │
│             │ مزامنة كل ساعة ↓                  │
│             │                                    │
└─────────────┼────────────────────────────────────┘
              │
              ↓
┌─────────────────────────────────────────────────┐
│  MongoDB Atlas (Cloud)                          │
│  ┌──────────────────────────────────┐           │
│  │  - آخر 7 أيام فقط                │           │
│  │  - 1,234 سجل تاريخي              │           │
│  │  - يمكن الوصول من الموبايل       │           │
│  └──────────────────────────────────┘           │
└─────────────────────────────────────────────────┘
```

### الفوائد:
- ✅ **Local:** كل البيانات محفوظة (6 أشهر)
- ✅ **Cloud:** بيانات خفيفة للوصول السريع (7 أيام)
- ✅ **توفير:** استخدام Free Tier (512 MB) كافي
- ✅ **سرعة:** Local أسرع، Cloud للوصول من أي مكان

---

## 🔧 استكشاف الأخطاء

### ❌ خطأ: "Authentication failed"
**الحل:**
- تأكد من استبدال `<password>` بكلمة المرور الحقيقية
- تأكد من عدم وجود أحرف خاصة في كلمة المرور (أو استخدم URL encoding)

### ❌ خطأ: "IP not whitelisted"
**الحل:**
1. اذهب إلى Atlas → **Network Access**
2. اضغط **"Add IP Address"**
3. اختر **"Allow Access from Anywhere"** (0.0.0.0/0)

### ❌ خطأ: "Could not connect to any servers"
**الحل:**
- تحقق من اتصال الإنترنت
- تحقق من أن الـ Cluster في حالة **"Active"**

---

## 💰 التكلفة

### Free Tier (M0):
- ✅ **مجاني تماماً**
- ✅ 512 MB تخزين
- ✅ Shared RAM
- ✅ كافي لـ:
  - 5-10 مزارع
  - آخر 7-14 يوم من البيانات
  - ~10,000 سجل تاريخي

### متى تحتاج Upgrade؟
- إذا تجاوزت 512 MB
- إذا احتجت أداء أعلى
- إذا احتجت نسخ احتياطي تلقائي

---

## 📱 ربط التطبيق بـ Cloud

### للويب:
- غيّر `MONGO_URI` في `.env` إلى Atlas URI
- أعد تشغيل السيرفر

### للموبايل:
1. افتح `lib/main.dart`
2. غيّر `baseUrl`:
   ```dart
   static const String baseUrl = 'https://your-server.com:3009';
   ```
3. تأكد من أن السيرفر يعمل على Cloud أيضاً

---

## ✅ الخلاصة

### ما تم إنجازه:
1. ✅ تفعيل ضغط البيانات (تقليل 40-60%)
2. ✅ حذف تلقائي بعد 6 أشهر (TTL Index)
3. ✅ تقليل تكرار الحفظ إلى 5 دقائق (تقليل 90%)
4. ✅ نظام Hybrid Sync جاهز
5. ✅ API endpoints للتحكم في المزامنة

### الخطوة التالية:
- إنشاء حساب MongoDB Atlas
- الحصول على Connection String
- تفعيل المزامنة في `.env`

---

## 🆘 الدعم

إذا واجهت أي مشكلة:
1. تحقق من الـ Console logs
2. تحقق من `.env` settings
3. اختبر الاتصال بـ Atlas من MongoDB Compass
4. اطلب المساعدة مع نسخ رسالة الخطأ كاملة

---

**تم إنشاء هذا الدليل بواسطة Antigravity AI** 🚀
