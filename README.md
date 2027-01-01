<div align="center">

# BterNet Proxy Switcher

**Smart browser proxy manager and automatic PAC router — companion extension for [BterNet](https://github.com/Hajiyor/bternet)**

[![Release](https://img.shields.io/github/v/release/Hajiyor/bternet-proxy-extension?style=flat-square&color=10b981)](https://github.com/Hajiyor/bternet-proxy-extension/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-0ea5e9?style=flat-square)](manifest.json)
[![Browsers](https://img.shields.io/badge/Browsers-Chrome%20%7C%20Edge%20%7C%20Brave%20%7C%20Firefox-6366f1?style=flat-square)](#installation)

[English](#english) · [فارسی](#فارسی)

</div>

---

<a id="english"></a>

## Overview

**BterNet Proxy Switcher** is a lightweight, 100% offline browser extension designed as the official browser companion for **[BterNet](https://github.com/Hajiyor/bternet)**. It gives you instant control over browser proxy routing without touching system-wide settings—allowing you to split traffic per domain, route domestic websites directly, and manage multiple custom proxy profiles with zero telemetry.

## Features

| Feature | Description |
| :--- | :--- |
| **4 Routing Modes** | **Direct**, **System Proxy**, **Auto Switch (Smart PAC)**, and unlimited **Custom Profiles**. |
| **Smart Domestic Bypass** | Bundles [`bootmortis/iran-hosted-domains`](https://github.com/bootmortis/iran-hosted-domains) (`*.ir` + 57,500+ domestically hosted domains) with an $O(1)$ hash-table PAC engine so local sites always open directly without lag. |
| **Per-Scheme Proxy Servers** | Configure a unified default proxy or set independent servers for `http://`, `https://`, and `ftp://` (`SOCKS5`, `HTTP`, `HTTPS`, `SOCKS4`) plus custom bypass lists. |
| **Failed Resource Detector** | Automatically detects domains that fail to load on the active tab, displays a badge counter, and lets you route selected failed domains to any profile and reload in one click. |
| **Bulk Rule Management** | Select individual or all routing rules to reassign their target profile or delete them in bulk, with wildcard (`*.domain.com`), URL, and Regex support. |
| **Backup & PAC Export** | Full import/export in standard `.bak` and `.json` formats, plus one-click `.pac` script export. |
| **4 Languages & 3 Themes** | Built-in **English**, **فارسی (RTL)**, **Русский**, and **中文** with Emerald, Dark, and Light themes. |
| **100% Offline & Private** | Zero external requests, zero analytics, zero tracking. Everything stays in local browser storage. See [PRIVACY.md](PRIVACY.md). |

## Installation

### Option 1 — Via BterNet Desktop Client (Recommended)
Open **BterNet** → **Settings** → **Browser Extension**, then click **Download & Install** next to your installed browser.

### Option 2 — Manual Installation (Chrome, Edge, Brave, Opera, Vivaldi)
1. Download `BterNet-Proxy-Chrome.zip` from the [Latest Release](https://github.com/Hajiyor/bternet-proxy-extension/releases/latest) and extract it to a permanent folder.
2. Open your browser's extensions page (`chrome://extensions`, `edge://extensions`, or `brave://extensions`).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the extracted folder.

### Option 3 — Manual Installation (Firefox)
1. Download `BterNet-Proxy-Firefox.zip` from the [Latest Release](https://github.com/Hajiyor/bternet-proxy-extension/releases/latest).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...** and select the downloaded archive or extracted `manifest.json`.

## License

Released under the [GNU General Public License v3.0](LICENSE).

---

<a id="فارسی"></a>

<div dir="rtl">

## معرفی (فارسی)

**BterNet Proxy Switcher** افزونه رسمی و مکمل مرورگر برای کلاینت **[BterNet](https://github.com/Hajiyor/bternet)** است. این افزونه به‌صورت کاملاً آفلاین و بدون نیاز به تغییر تنظیمات کل سیستم، امکان مدیریت دقیق پروکسی مرورگر، تفکیک هوشمند سایت‌های داخلی و خارجی و ساخت پروفایل‌های اختصاصی را فراهم می‌کند.

## امکانات کلیدی

- **۴ حالت مسیریابی:** **اتصال مستقیم**، **پروکسی سیستم**، **اتو سوییچ (مسیریابی هوشمند)** و **پروفایل‌های اختصاصی نامحدود**.
- **عبور مستقیم سایت‌های داخلی:** مجهز به لیست کامل [`bootmortis/iran-hosted-domains`](https://github.com/bootmortis/iran-hosted-domains) (بیش از ۱۲۷٬۰۰۰ دامنه شامل تمام `*.ir`ها و ۵۷٬۵۰۰+ دامنه میزبانی‌شده در ایران) با جستجوی آنی و بدون افت سرعت در موتور PAC.
- **جدول کامل سرورهای پروکسی:** تنظیم یک پروکسی پیش‌فرض برای کل ترافیک یا تعیین سرور و پروتکل مجزا برای `http://`، `https://` و `ftp://` (`SOCKS5`، `HTTP`، `HTTPS`، `SOCKS4`) همراه با لیست استثنا (Bypass).
- **تشخیص خودکار منابع خطادار:** شناسایی دامنه‌هایی که در صفحه فعلی باز نشده‌اند و امکان افزودن گروهی آن‌ها به پروفایل دلخواه و رفرش صفحه با یک کلیک.
- **مدیریت گروهی قوانین:** انتخاب تکی یا همگانی قوانین برای تغییر یکجای پروفایل مقصد یا حذف گروهی، با پشتیبانی از Wildcard، آدرس URL و Regex.
- **پشتیبان‌گیری و خروجی PAC:** پشتیبانی کامل از بازیابی و ذخیره فایل‌های `.bak` و `.json` و دریافت مستقیم فایل `.pac`.
- **۴ زبانه و ۳ تم رنگی:** پشتیبانی کامل از **فارسی (راست‌چین)**، **English**، **Русский** و **中文** در تم‌های زمردی، تیره و روشن.
- **کاملاً آفلاین و امن:** بدون ارسال هیچ‌گونه اطلاعات به سرور خارجی و بدون ردیابی ([سیاست حریم خصوصی](PRIVACY.md)).

## راهنمای نصب

### روش اول — از داخل برنامه BterNet (پیشنهادی)
در کلاینت ویندوزی **BterNet** وارد **تنظیمات ← افزونه مرورگر** شوید و روی **دانلود و نصب** کنار مرورگر خود کلیک کنید.

### روش دوم — نصب دستی روی Chrome / Edge / Brave / Opera / Vivaldi
1. فایل `BterNet-Proxy-Chrome.zip` را از صفحه [Releases](https://github.com/Hajiyor/bternet-proxy-extension/releases/latest) دانلود و در یک پوشه ثابت از حالت فشرده خارج کنید.
2. وارد صفحه افزونه‌های مرورگر (`chrome://extensions` یا `edge://extensions` یا `brave://extensions`) شوید.
3. گزینه **Developer mode** را فعال کنید.
4. روی **Load unpacked** کلیک کرده و پوشه استخراج‌شده را انتخاب کنید.

### روش سوم — نصب دستی روی Firefox
1. فایل `BterNet-Proxy-Firefox.zip` را از صفحه [Releases](https://github.com/Hajiyor/bternet-proxy-extension/releases/latest) دانلود کنید.
2. وارد آدرس `about:debugging#/runtime/this-firefox` شوید.
3. روی **Load Temporary Add-on...** کلیک کرده و فایل دانلودشده یا `manifest.json` آن را انتخاب کنید.

## مجوز انتشار

این پروژه تحت مجوز **[GNU GPL v3.0](LICENSE)** منتشر شده است.

</div>
