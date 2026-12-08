const CATALOG_ITEMS = [
  // Breadboards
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
  }
];

function renderCatalog(filterCat = 'all') {
  const grid = document.getElementById('catalogGrid');
  if (!grid) return;

  const items = filterCat === 'all'
    ? CATALOG_ITEMS
    : CATALOG_ITEMS.filter(item => item.category === filterCat);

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
