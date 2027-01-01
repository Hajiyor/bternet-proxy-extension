# BterNet Proxy Switcher

افزونه مکمل مرورگر برای کلاینت **[BterNet](https://github.com/Hajiyor/bternet)** — کنترل هوشمند پروکسی مرورگر و مسیریابی خودکار (مشابه SwitchyOmega) با طراحی مدرن، سریع، چهارزبانه و کاملاً آفلاین.

A clean, offline, multi-language browser proxy switcher and smart PAC router companion for **[BterNet](https://github.com/Hajiyor/bternet)** (supports Chrome, Edge, Brave, Opera, Vivaldi, and Firefox).

---

## ویژگی‌ها / Features

- **۴ حالت اتصال:** اتصال مستقیم (Direct)، پروکسی سیستم (System Proxy)، اتو سوییچ هوشمند (Auto Switch) و پروفایل‌های اختصاصی نامحدود.
- **مسیریابی هوشمند ایران (داخلی مستقیم):** مجهز به لیست کامل [`bootmortis/iran-hosted-domains`](https://github.com/bootmortis/iran-hosted-domains) (بیش از ۱۲۷٬۰۰۰ دامنه شامل `*.ir` و ۵۷٬۵۰۰+ دامنه میزبانی‌شده در ایران) با جستجوی $O(1)$ و بدون افت سرعت.
- **پشتیبانی از جدول کامل پروتکل‌ها:** تنظیم مجزا برای `(default)`، `http://`، `https://` و `ftp://` (SOCKS5 / HTTP / HTTPS / SOCKS4).
- **تشخیص خودکار منابع خطادار (Failed Resources):** نمایش دامنه‌هایی که در صفحه فعلی با خطا مواجه شده‌اند و افزودن گروهی آن‌ها به پروفایل دلخواه با یک کلیک.
- **سازگار با فایل `.bak` افزونه SwitchyOmega:** ایمپورت و اکسپورت کامل پروفایل‌ها و قوانین `.bak` و خروجی فایل `.pac`.
- **۴ زبانه و ۳ تم رنگی:** فارسی (RTL)، English، Русский، 中文 — تم زمردی BterNet، تیره و روشن.
- **۱۰۰٪ آفلاین و بدون ردیابی:** هیچ داده‌ای به هیچ سروری ارسال نمی‌شود. ([Privacy Policy](PRIVACY.md))

---

## نصب / Installation

### Chrome / Edge / Brave / Opera / Vivaldi
1. فایل `BterNet-Proxy-Chrome.zip` را از بخش [Releases](https://github.com/Hajiyor/bternet-proxy-extension/releases/latest) دانلود و از حالت فشرده خارج کنید.
2. وارد آدرس `chrome://extensions` (یا `edge://extensions` / `brave://extensions`) شوید.
3. گزینه **Developer mode** را فعال کنید.
4. روی **Load unpacked** کلیک کرده و پوشه استخراج‌شده را انتخاب کنید.

### Firefox
1. فایل `BterNet-Proxy-Firefox.zip` را از بخش [Releases](https://github.com/Hajiyor/bternet-proxy-extension/releases/latest) دانلود کنید.
2. وارد `about:debugging#/runtime/this-firefox` شوید.
3. روی **Load Temporary Add-on...** کلیک کرده و فایل `manifest.json` یا فایل `.zip` را انتخاب کنید.

> همچنین می‌توانید مستقیماً از داخل برنامه **BterNet Native** (بخش **تنظیمات ← افزونه مرورگر**) افزونه را دانلود و در مرورگرهای نصب‌شده باز کنید.
