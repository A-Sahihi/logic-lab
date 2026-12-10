const CATALOG_ITEMS = [
  // Breadboards
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۱۰۰ سوراخه (مینی فشرده)',
    desc: 'برد کوچک بدون ریل تغذیه برای تمرین‌های بسیار ساده، تست قطعات تکی و مدارهای آموزشی کم‌اتصال.',
    spec: 'تعداد نقاط: ۱۰۰ | بدون ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۲۰۰ سوراخه (فشرده)',
    desc: 'اندازه‌ای بین بردهای مینی و نیمه‌طول؛ مناسب نمونه‌سازی مدارهای کوچک و تمرین گیت‌های منطقی.',
    spec: 'تعداد نقاط: ۲۰۰ | بدون ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۳۰۰ سوراخه (نیمه‌فشرده)',
    desc: 'بردی بدون ریل تغذیه مجزا برای مدارهای آموزشی متوسط و نصب چند قطعه DIP.',
    spec: 'تعداد نقاط: ۳۰۰ | بدون ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۸۰۰/۸۳۰ سوراخه (استاندارد آزمایشگاه)',
    desc: 'برد اصلی آزمایشگاه مدار منطقی بدون نیاز به لحیم‌کاری. دارای دو ریل تغذیه (+ و −) در بالا و پایین و شیار میانی استاندارد برای نصب آی‌سی‌های DIP.',
    spec: 'تعداد نقاط: ۸۳۰ | اتصال: ستون‌های ۵تایی عمودی'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۴۰۰ سوراخه (نیمه‌طول)',
    desc: 'مناسب برای آزمایش‌های کوچک‌تر با یک یا دو آی‌سی. ساختار ریل تغذیه و ستون‌های آن مشابه مدل ۸۳۰ سوراخه است.',
    spec: 'تعداد نقاط: ۴۰۰ | مناسب مدارهای تک‌گیتی'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۱۷۰ سوراخه (مینی)',
    desc: 'برد فشرده بدون ریل تغذیه مجزا؛ مناسب تست سریع قطعات تکی مانند یک LED یا کلید ساده.',
    spec: 'تعداد نقاط: ۱۷۰ | بدون ریل تغذیه'
  },

  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۸۴۰ سوراخه (استاندارد عریض)',
    desc: 'نسخه عریض بردبرد استاندارد با شیار مرکزی DIP و ریل‌های تغذیه در دو سمت.',
    spec: 'تعداد نقاط: ۸۴۰ | دارای ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۱۶۶۰ سوراخه (دوبرابر طول استاندارد)',
    desc: 'سطح بزرگ برای مدارهای چندبخشی و تمرین‌هایی با تعداد قطعات و اتصالات بیشتر.',
    spec: 'تعداد نقاط: ۱۶۶۰ | دارای ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۲۴۲۰ سوراخه (بزرگ آزمایشگاهی)',
    desc: 'برد بسیار بزرگ برای مونتاژ مدارهای آموزشی گسترده و چندمرحله‌ای.',
    spec: 'تعداد نقاط: ۲۴۲۰ | دارای ریل تغذیه'
  },

  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۲۷۰ سوراخه (متوسط)',
    desc: 'برد بدون ریل تغذیه برای تمرین‌های متوسط و مدارهای چندقطعه‌ای.',
    spec: 'تعداد نقاط: ۲۷۰ | بدون ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۶۳۰ سوراخه (استاندارد بدون ریل)',
    desc: 'برد بلند با ناحیه اتصال اصلی و بدون ریل‌های مستقل تغذیه.',
    spec: 'تعداد نقاط: ۶۳۰ | بدون ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۱۴۰ سوراخه (مینی باریک)',
    desc: 'مدل بسیار کوچک برای نمونه‌سازی سریع و مدارهای ساده.',
    spec: 'تعداد نقاط: ۱۴۰ | بدون ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۳۵۰ سوراخه (بدون ریل)',
    desc: 'مدل فشرده و کشیده برای تمرین‌های آموزشی با چند قطعه.',
    spec: 'تعداد نقاط: ۳۵۰ | بدون ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۵۰۰ سوراخه (ریل‌دار)',
    desc: 'برد متوسط با ریل‌های تغذیه در دو سمت برای مدارهای آموزشی.',
    spec: 'تعداد نقاط: ۵۰۰ | دارای ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۷۰۰ سوراخه (ریل‌دار بلند)',
    desc: 'سطح بزرگ‌تر از مدل نیمه‌طول، مناسب مدارهای چندبخشی.',
    spec: 'تعداد نقاط: ۷۰۰ | دارای ریل تغذیه'
  },
  {
    category: 'breadboard',
    badge: 'بردبردها',
    title: 'بردبرد ۱۰۰۰ سوراخه (آزمایشگاهی عریض)',
    desc: 'مدل بزرگ برای مدارهای آموزشی گسترده با ریل‌های تغذیه.',
    spec: 'تعداد نقاط: ۱۰۰۰ | دارای ریل تغذیه'
  },

  // ICs
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7404 (گیت NOT — ۶ معکوس‌کننده)',
    desc: 'دارای ۶ گیت NOT مستقل. خروجی هر گیت برعکس ورودی آن است (۰ به ۱ و ۱ به ۰ تبدیل می‌شود).',
    spec: 'تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND) | خانواده TTL'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7408 (گیت AND — ۴ گیت ۲ورودی)',
    desc: 'خروجی هر گیت فقط زمانی ۱ می‌شود که هر دو ورودی آن ۱ باشند.',
    spec: 'تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND) | ۴ گیت مستقل'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7432 (گیت OR — ۴ گیت ۲ورودی)',
    desc: 'اگر حداقل یکی از دو ورودی ۱ باشد، خروجی ۱ خواهد شد.',
    spec: 'تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND) | ۴ گیت مستقل'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7400 (گیت NAND — ۴ گیت ۲ورودی)',
    desc: 'نقیض گیت AND؛ خروجی فقط وقتی هر دو ورودی ۱ باشند صفر می‌شود. پرکاربردترین آی‌سی جامع.',
    spec: 'تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND) | ۴ گیت مستقل'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7402 (گیت NOR — ۴ گیت ۲ورودی)',
    desc: 'نقیض گیت OR؛ خروجی فقط زمانی ۱ است که هر دو ورودی ۰ باشند. توجه: پایه ۱ خروجی و پایه‌های ۲ و ۳ ورودی هستند.',
    spec: 'تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND) | ترتیب پایه معکوس'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7486 (گیت XOR — ۴ گیت ۲ورودی)',
    desc: 'خروجی زمانی ۱ می‌شود که دو ورودی با هم متفاوت باشند (یکی ۰ و دیگری ۱).',
    spec: 'تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND) | ۴ گیت مستقل'
  },

  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7414 (شش معکوس‌کننده اشمیت‌تریگر)',
    desc: 'شش ورودی اشمیت‌تریگر با خروجی معکوس؛ برای پاک‌سازی سیگنال‌های کند یا نویزی کاربرد دارد. مدل منطقی شبیه‌ساز، NOT ایده‌آل است.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 74132 (چهار NAND اشمیت‌تریگر)',
    desc: 'چهار گیت NAND دوورودی با ورودی اشمیت‌تریگر؛ برای مدارهای منطقی و شکل‌دهی سیگنال استفاده می‌شود.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7430 (گیت NAND هشت‌ورودی)',
    desc: 'یک گیت NAND با هشت ورودی؛ خروجی در صورت یک بودن همه ورودی‌ها صفر می‌شود.',
    spec: '۱۴ پایه | خروجی: پایه ۸ | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },

  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7406 (شش بافر معکوس‌کننده)',
    desc: 'شش بافر معکوس‌کننده با خروجی کلکتور باز؛ مدل منطقی شبیه‌ساز رفتار NOT را نمایش می‌دهد.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7407 (شش بافر غیرمعکوس‌کننده)',
    desc: 'شش بافر غیرمعکوس‌کننده برای تقویت توان خروجی؛ مدل منطقی شبیه‌ساز رفتار BUF را نمایش می‌دهد.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7410 (سه NAND سه‌ورودی)',
    desc: 'دارای سه گیت NAND سه‌ورودی مستقل.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7411 (سه AND سه‌ورودی)',
    desc: 'دارای سه گیت AND سه‌ورودی مستقل.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7420 (دو NAND چهارورودی)',
    desc: 'دو گیت NAND چهارورودی برای ترکیب چند شرط منطقی.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7421 (دو AND چهارورودی)',
    desc: 'دو گیت AND چهارورودی مستقل.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7427 (سه NOR سه‌ورودی)',
    desc: 'سه گیت NOR سه‌ورودی مستقل.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 74266 (چهار XNOR دوورودی)',
    desc: 'چهار گیت XNOR؛ خروجی زمانی ۱ می‌شود که دو ورودی برابر باشند.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7474 (دو فلیپ‌فلاپ D)',
    desc: 'دو فلیپ‌فلاپ D برای ذخیره یک بیت داده؛ بخش ترتیبی در این نسخه هنوز شبیه‌سازی کامل ندارد.',
    spec: '۱۴ پایه | تغذیه: پایه ۱۴ (+5V)، پایه ۷ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7447 (مبدل BCD به سون‌سگمنت)',
    desc: 'درایور نمایشگر هفت‌بخشی برای نمایش ارقام ده‌دهی از ورودی BCD؛ خروجی‌های آن در مدل فعلی به‌صورت مدار داخلی کامل شبیه‌سازی نمی‌شوند.',
    spec: '۱۶ پایه | تغذیه: پایه ۱۶ (+5V)، پایه ۸ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7476 (دو فلیپ‌فلاپ JK)',
    desc: 'دو فلیپ‌فلاپ JK برای مدارهای ترتیبی؛ مدل فعلی اطلاعات قطعه را نمایش می‌دهد اما عملکرد ترتیبی کامل ندارد.',
    spec: '۱۶ پایه | تغذیه مطابق دیتاشیت'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 7483 (جمع‌کننده ۴ بیتی)',
    desc: 'جمع‌کننده کامل چهار بیتی برای جمع دو عدد دودویی؛ عملکرد داخلی آن در نسخه فعلی به‌صورت گیت‌به‌گیت پیاده‌سازی نشده است.',
    spec: '۱۶ پایه | تغذیه مطابق دیتاشیت'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 74138 (رمزگشای ۳ به ۸)',
    desc: 'دیکودر سه‌به‌هشت با ورودی‌های Enable؛ در این نسخه به‌صورت قطعه سه‌بعدی قابل نصب است و منطق داخلی کامل ندارد.',
    spec: '۱۶ پایه | تغذیه: پایه ۱۶ (+5V)، پایه ۸ (GND)'
  },
  {
    category: 'ic',
    badge: 'آی‌سی‌های منطقی',
    title: 'آی‌سی 74151 (مالتی‌پلکسر ۸ به ۱)',
    desc: 'انتخاب یکی از هشت ورودی داده با سه خط انتخاب؛ در نسخه فعلی مدل سه‌بعدی موجود است اما منطق داخلی کامل نیست.',
    spec: '۱۶ پایه | تغذیه: پایه ۱۶ (+5V)، پایه ۸ (GND)'
  },
  {
    category: 'ic',
    badge: 'خانواده LS-TTL',
    title: 'آی‌سی 74LS00 / 74LS02 / 74LS04',
    desc: 'نسخه‌های کم‌مصرف خانواده LS برای گیت‌های NAND، NOR و NOT؛ رفتار بولی آن‌ها در شبیه‌ساز مانند مدل پایه است.',
    spec: '۱۴ پایه | خانواده 74LS'
  },
  {
    category: 'ic',
    badge: 'خانواده LS-TTL',
    title: 'آی‌سی 74LS08 / 74LS32 / 74LS86',
    desc: 'نسخه‌های LS گیت‌های AND، OR و XOR؛ در شبیه‌ساز با همان منطق مدل‌های پایه کار می‌کنند.',
    spec: '۱۴ پایه | خانواده 74LS'
  },

  // Wires
  {
    category: 'wire',
    badge: 'سیم سوسماری و رابط',
    title: 'سیم سوسماری (Alligator Clip)',
    desc: 'سیم دارای گیره فلزی فنری در دو سر برای انتقال برق از ترمینال‌های منبع تغذیه به ریل بردبرد یا تست سریع.',
    spec: 'رنگ استاندارد: قرمز (+VCC) و مشکی (GND)'
  },
  {
    category: 'wire',
    badge: 'سیم سوسماری و رابط',
    title: 'سیم جامپر نر-به-نر (Jumper Wire)',
    desc: 'سیم‌های سوزنی برای برقراری ارتباط بین سوراخ‌های مختلف بردبرد، پایه‌های آی‌سی و قطعات.',
    spec: 'رنگ‌بندی متنوع برای تفکیک سیگنال و تغذیه'
  },

  // Power Supply
  {
    category: 'psu',
    badge: 'منبع تغذیه',
    title: 'منبع تغذیه ۵ ولت ثابت (TTL)',
    desc: 'تأمین‌کننده ولتاژ دقیق ۵ ولت DC مورد نیاز برای تغذیه آی‌سی‌های سری 74xx بدون خطر سوختن آی‌سی.',
    spec: 'ولتاژ خروجی: +5.0V DC رگوله‌شده'
  },
  {
    category: 'psu',
    badge: 'منبع تغذیه',
    title: 'منبع تغذیه متغیر آزمایشگاهی (۰ تا ۱۲ ولت)',
    desc: 'منبع تغذیه رومیزی با امکان تنظیم ولتاژ. در مدارهای TTL باید روی ۵ ولت تنظیم شود.',
    spec: 'بازه ولتاژ: 0–12V | هشدار: بالای 5.5V به 74xx آسیب می‌زند'
  },
  {
    category: 'psu',
    badge: 'منبع تغذیه',
    title: 'ماژول تغذیه بردبرد (MB102)',
    desc: 'ماژول کوچکی که مستقیم روی ریل‌های بردبرد نصب می‌شود و ولتاژ انتخابی 3.3V یا 5V را فراهم می‌کند.',
    spec: 'خروجی دوگانه: 3.3V / 5V'
  },

  // LEDs
  {
    category: 'led',
    badge: 'ال‌ای‌دی‌ها',
    title: 'ال‌ای‌دی ۵ میلی‌متری (قرمز، سبز، زرد، آبی)',
    desc: 'دیود نوری برای نمایش خروجی منطقی ۱ (روشن) و ۰ (خاموش). پایه بلندتر آند (+) و پایه کوتاه‌تر کاتد (−) است.',
    spec: 'ولتاژ کاری: ~1.8V تا 3.2V | نیاز به مقاومت سری'
  },

  // Resistors
  {
    category: 'resistor',
    badge: 'مقاومت‌ها',
    title: 'مقاومت ۲۲۰ و ۳۳۰ اهم (محافظ LED)',
    desc: 'محدودکننده جریان برای جلوگیری از سوختن LED هنگام اتصال به خروجی ۵ ولت گیت‌ها یا منبع تغذیه.',
    spec: 'کد رنگی ۳۳۰Ω: نارنجی-نارنجی-قهوه‌ای | ۲۲۰Ω: قرمز-قرمز-قهوه‌ای'
  },
  {
    category: 'resistor',
    badge: 'مقاومت‌ها',
    title: 'مقاومت ۱ تا ۱۰ کیلواهم (Pull-up / Pull-down)',
    desc: 'برای تثبیت وضعیت ورودی کلیدها و جلوگیری از شناور ماندن (Floating) پایه‌های ورودی آی‌سی استفاده می‌شود.',
    spec: 'کد رنگی ۱۰kΩ: قهوه‌ای-مشکی-نارنجی'
  },
  // DC workbench components
  { lab:'dc', category:'psu', badge:'DC PSU', title:'GPS-2303 bench power supply', desc:'Dual-channel bench supply with adjustable voltage and current limit.', spec:'DC output | independent, series and parallel modes' },
  { lab:'dc', category:'meter', badge:'Digital multimeter', title:'MS8200G multimeter', desc:'Measures voltage, current and resistance in DC experiments.', spec:'COM, V/Ω and mA/10A input sockets' },
  { lab:'dc', category:'meter', badge:'Digital multimeter', title:'MS8200C multimeter', desc:'Digital multimeter for electrical measurements.', spec:'Select measurement mode and matching input socket' },
  { lab:'dc', category:'meter', badge:'Digital multimeter', title:'DT-9205A multimeter', desc:'Voltage, current and resistance measurement.', spec:'Black probe in COM; red probe in the matching input' },
  { lab:'dc', category:'resistor', badge:'Electrical resistor', title:'Axial and ceramic resistor', desc:'Limits current, creates voltage drop and supports Ohm law experiments.', spec:'Resistance unit: ohm (Ω)' },
  { lab:'dc', category:'wire', badge:'Leads and connectors', title:'Banana plugs and test leads', desc:'Connects supply, meters and circuit elements while preserving polarity.', spec:'Wire color identifies the lead; verify terminal polarity' },
  { lab:'dc', category:'meter', badge:'Meter accessories', title:'Multimeter probes and terminals', desc:'Connects measurement inputs to circuit points.', spec:'For current measurement, connect the meter in series' }

];

function renderCatalog(filterCat = 'all') {
  const grid = document.getElementById('catalogGrid');
  if (!grid) return;

  const lab = window.catalogActiveLab || 'logic';
  const query = (document.getElementById('catalogSearch')?.value || '').trim().toLocaleLowerCase();
  const scoped = CATALOG_ITEMS.filter(item => (item.lab || 'logic') === lab);
  const items = scoped.filter(item => (filterCat === 'all' || item.category === filterCat) && (!query || [item.title,item.desc,item.spec,item.badge].join(' ').toLocaleLowerCase().includes(query)));

  grid.innerHTML = items.map(item => `
    <article class="catalog-card">
      <span class="cat-badge">${item.badge}</span>
      <h3>${item.title}</h3>
      <p>${item.desc}</p>
      <div class="spec-line">${item.spec}</div>
    </article>
  `).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  renderCatalog('all');

  const filterBar = document.getElementById('catalogFilters');
  if (filterBar) {
    filterBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-chip');
      if (!btn) return;
      filterBar.querySelectorAll('.filter-chip').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderCatalog(btn.dataset.cat);
    });
  }
});
