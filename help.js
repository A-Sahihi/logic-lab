const guides={
simulator:{title:"راهنمای شبیه‌ساز آزمایشگاه",items:[
"نوع بردبرد و منبع تغذیه را از پنل انتخاب کنید؛ منبع را روشن یا خاموش کنید.",
"برای تغذیه، ابتدا ترمینال + قرمز یا − مشکی و سپس ریل بردبرد را کلیک کنید.",
"ابزار آی‌سی، LED، مقاومت یا کلید ۰/۱ را انتخاب و محل قطعه را روی بردبرد کلیک کنید.",
"ابزار «سیم رابط» را انتخاب و دو سوراخ را به‌ترتیب کلیک کنید.",
"برای تغییر ورودی، روی کلید ۰/۱ قرارگرفته روی برد کلیک کنید.",
"با نگه‌داشتن نشانگر روی آی‌سی یا قطعه، مشخصات آن را ببینید.",
"مدارهای آماده AND، NOT و NAND را از نوار بالا انتخاب کنید؛ «پاک کردن برد» همه را حذف می‌کند.",
"با درگ، چرخش و زوم دوربین را تنظیم کنید؛ محل پنل ابزارها نیز قابل تغییر است.",
"قرمز = منطقی ۱، آبی = منطقی ۰ و خاکستری = شناور.",
"پیش از روشن‌کردن منبع، پایه‌های VCC و GND آی‌سی‌ها را وصل کنید."
]},
dc:{title:"راهنمای آزمایشگاه مدار DC",items:[
"دوربین: درگ فضای خالی = چرخش؛ چرخ ماوس یا دو انگشت = زوم؛ Shift+درگ یا دو انگشت = پن. از نمای بالا و بازنشانی استفاده کنید.",
"قطعه را از پنل روی میز بکشید؛ برای جابه‌جایی درگ، چرخش R و حذف Delete را بزنید.",
"برای سیم‌کشی دو ترمینال را به‌ترتیب کلیک کنید؛ رنگ را از نوار ابزار برگزینید. Esc لغو می‌کند؛ چند سیم روی یک ترمینال مجاز است.",
"برای حذف سیم، آن را انتخاب و Delete بزنید؛ راست‌کلیک روی سیم نیز آن را حذف می‌کند.",
"GPS-2303: ولوم‌ها ولتاژ و محدودیت جریان را تغییر می‌دهند؛ Power و Output را جداگانه کنترل کنید. Tracking بین Independent، Series و Parallel می‌چرخد.",
"چراغ CC یعنی جریان به حد تنظیم‌شده رسیده و منبع برای محدودکردن جریان، ولتاژ را پایین می‌آورد.",
"مولتی‌متر: حالت و رنج را انتخاب کنید. ولت‌متر موازی با COM و VΩ؛ آمپرمتر سری با COM و mA یا 10A.",
"اهم‌متر فقط برای مقاومت جداشده و مدار خاموش است. آمپرمتر را هرگز موازی منبع نکنید؛ فیوز می‌سوزد و از پنل مشخصات قابل تعویض است.",
"ورودی mA حدود ۱Ω مقاومت داخلی دارد و جریان را اندکی کمتر نشان می‌دهد.",
"آزمایش آماده را بارگذاری کنید، هدف و مقادیر تئوری را بخوانید؛ داده را ثبت/حذف و CSV صادر کنید. شیب نمودار V-I برابر مقاومت است.",
"Undo/Redo، ذخیره، بارگذاری، JSON و پاک‌کردن میز در نوار ابزار هستند.",
"ACV پشتیبانی نمی‌شود و صفر نشان می‌دهد؛ مولتی‌مترها مدل ساده‌شده‌ی آموزشی‌اند."
]}
};
const overlay=document.getElementById("helpOverlay"),dialog=overlay.querySelector(".help-dialog"),content=document.getElementById("helpContent"),title=document.getElementById("helpTitle"),close=overlay.querySelector(".help-close");
let previous=null,oldOverflow="";
function shut(){if(overlay.hidden)return;overlay.hidden=true;document.body.style.overflow=oldOverflow;previous?.focus();previous=null;}
function open(name,trigger){const guide=guides[name];if(!guide)return;previous=trigger;oldOverflow=document.body.style.overflow;title.textContent=guide.title;content.replaceChildren();const ul=document.createElement("ul");guide.items.forEach(item=>{const li=document.createElement("li");li.textContent=item;ul.appendChild(li);});content.appendChild(ul);overlay.hidden=false;document.body.style.overflow="hidden";close.focus();}
document.querySelectorAll("[data-help-open]").forEach(button=>button.addEventListener("click",()=>open(button.dataset.helpOpen,button)));
close.addEventListener("click",shut);
overlay.addEventListener("click",e=>{if(e.target===overlay)shut();});
document.addEventListener("keydown",e=>{if(overlay.hidden)return;if(e.key==="Escape"){e.preventDefault();shut();return;}if(e.key==="Tab"){const items=[...dialog.querySelectorAll("button,[href],input,select,textarea,[tabindex]:not([tabindex='-1'])")].filter(el=>!el.disabled);if(!items.length){e.preventDefault();dialog.focus();return;}const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});