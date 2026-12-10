# آزمون‌های مرورگری Logic Lab

## اجرای کامل
از ریشهٔ مخزن اجرا کنید:

```powershell
npm run test:dc
```

این دستور سرور محلی را در صورت نیاز اجرا می‌کند و سه مجموعه را به‌ترتیب اجرا می‌کند:
1. `tests/dc-browser-tests.cjs` — مراحل ۳ و ۴، اتصالات و فیزیک DC
2. `tests/stage5-browser-tests.cjs` — آزمایش‌های آماده، جدول، CSV و نمودار
3. `tests/tab-isolation-3d.cjs` — ایزوله‌سازی تب‌ها، WebGL سه‌بعدی، کنترل‌ها، لمس و چرخهٔ عمر رندر

Playwright از Chromium/Chrome با SwiftShader استفاده می‌کند:
`--use-gl=swiftshader --enable-unsafe-swiftshader`.
اگر WebGL ساخته نشود، تست سه‌بعدی FAIL می‌شود و PASS جعلی ثبت نمی‌شود.

## اجرای مستقل
با سرور فعال روی `127.0.0.1:3456`:
- `npm run test:dc:stage3-4`
- `npm run test:dc:stage5`
- `node tests/tab-isolation-3d.cjs`

## گزارش‌ها و تصاویر
- `tests/report-stage-a.json`
- `tests/report-stage-b.json`
- `tests/report-tab-3d.json`
- تشخیص اولیه و علت‌ها: `tests/phase1-diagnosis.md`
- تصاویر قبل/بعد و زوایای سه‌بعدی: `tests/screenshots/`

مجموعهٔ فاز ۱ از هر سه تب در اندازه‌های 390، 768 و 1440 پیکسل اسکرین‌شات «قبل» گرفته است. اجرای نهایی نیز برای هر تب و هر اندازه تصویر «بعد» ذخیره می‌کند.
