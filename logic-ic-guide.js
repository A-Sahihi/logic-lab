(() => {
'use strict';
document.addEventListener('DOMContentLoaded', () => {
  const wait = (n=0) => {
    if (window.logicLabTestAPI?.icSpecs && document.getElementById('boardStage')) return init();
    if (n < 120) setTimeout(() => wait(n+1), 100);
  };
  wait();
}, { once:true });

function init() {
  const stage=document.getElementById('boardStage'), api=window.logicLabTestAPI, specs=api.icSpecs;
  if (!stage || stage.querySelector('#logicGuideBtn')) return;
  const button=document.createElement('button');
  button.type='button'; button.id='logicGuideBtn'; button.className='logic-guide-launch';
  button.title='تور راهنمای آزمایش آی‌سی'; button.setAttribute('aria-label','تور راهنمای آزمایش آی‌سی');
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.1 1.9c-1.1.9-1.7 1.2-1.7 2.6M12 17h.01"/></svg><span>راهنما</span>';
  stage.append(button);

  const overlay=document.createElement('div');
  overlay.className='logic-guide-overlay'; overlay.hidden=true;
  overlay.innerHTML=[
    '<section class="logic-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="logicGuideTitle">',
    '<header class="logic-guide-header"><div><span class="logic-guide-kicker">LOGIC LAB · IC TUTOR</span><h2 id="logicGuideTitle">راهنمای آزمایش آی‌سی</h2></div><button type="button" class="logic-guide-close" aria-label="بستن">×</button></header>',
    '<div class="logic-guide-body"></div>',
    '<footer class="logic-guide-footer"><span class="logic-guide-progress" aria-live="polite"></span><div class="logic-guide-actions"><button type="button" class="logic-guide-back" disabled>مرحله قبل</button><button type="button" class="logic-guide-next">انتخاب آی‌سی</button></div></footer>',
    '</section>'
  ].join('');
  document.body.append(overlay);
  const body=overlay.querySelector('.logic-guide-body'), progress=overlay.querySelector('.logic-guide-progress');
  const back=overlay.querySelector('.logic-guide-back'), next=overlay.querySelector('.logic-guide-next');
  let selected=null, steps=[], index=-1, previousFocus=null;

  function close() {
    if (overlay.hidden) return;
    overlay.hidden=true; document.body.classList.remove('logic-guide-open');
    document.querySelectorAll('.logic-guide-target').forEach(x=>x.classList.remove('logic-guide-target'));
    if(previousFocus?.focus) previousFocus.focus({preventScroll:true});
  }
  function showPicker() {
    previousFocus=document.activeElement; body.replaceChildren();
    const intro=document.createElement('p'); intro.className='logic-guide-intro';
    intro.textContent='ابتدا آی‌سی مورد آزمایش را انتخاب کنید. فهرست از مدل‌های واقعی پشتیبانی‌شده در شبیه‌ساز ساخته شده است.';
    const search=document.createElement('input'); search.type='search'; search.className='logic-guide-search';
    search.placeholder='جست‌وجوی کد یا نام آی‌سی…'; search.setAttribute('aria-label','جست‌وجوی آی‌سی');
    const select=document.createElement('select'); select.className='logic-guide-select'; select.size=7; select.setAttribute('aria-label','انتخاب مدل آی‌سی');
    const desc=document.createElement('p'); desc.className='logic-guide-description';
    const codes=Object.keys(specs);
    function populate() {
      const q=search.value.trim().toLocaleLowerCase();
      const matches=codes.filter(code=>(code+' '+specs[code].name+' '+specs[code].desc).toLocaleLowerCase().includes(q));
      select.replaceChildren();
      matches.forEach(code=>{const o=document.createElement('option');o.value=code;o.textContent=specs[code].name;select.append(o);});
      if(matches.length){select.value=selected&&matches.includes(selected)?selected:matches[0];desc.textContent=specs[select.value].desc;}
      else desc.textContent='آی‌سی با این عبارت پیدا نشد.';
    }
    search.addEventListener('input',populate);
    select.addEventListener('change',()=>{desc.textContent=specs[select.value]?.desc||'';});
    populate();
    const start=document.createElement('button');start.type='button';start.className='logic-guide-start';start.textContent='اجرای راهنمای این آی‌سی';
    start.addEventListener('click',()=>{
      if(!specs[select.value])return;
      selected=select.value; api.setActiveTool('ic'); api.setIcType(selected);
      steps=buildSteps(selected); index=0; renderStep();
    });
    body.append(intro,search,select,desc,start);
    progress.textContent='انتخاب قطعه';back.disabled=true;next.disabled=true;next.textContent='انتخاب آی‌سی';
    overlay.hidden=false;document.body.classList.add('logic-guide-open');search.focus();
  }

  function buildSteps(code) {
    const spec=specs[code], count=spec.pins||14, vcc=spec.vccPin||count, gnd=spec.gndPin||count/2;
    const ic={type:code,startCol:10}, vccHole=api.getIcPinHole(ic,vcc), gndHole=api.getIcPinHole(ic,gnd);
    const gate=spec.gates?.[0], board=api.getBoardConfig();
    const list=[
      {title:'آماده‌سازی و جهت نصب',target:'#toolPalette',text:'ابزار «آی‌سی منطقی (74xx)» در نوار عمودی کنار برد قرار دارد. مدل '+spec.name+' انتخاب شده است. برای این راهنمای نمونه از برد استاندارد ۸۳۰ سوراخه با ریل تغذیه استفاده کنید. شیار نیم‌دایرهٔ بدنه آی‌سی باید سمت چپ قطعه باشد.',action:'ابزار آی‌سی فعال است؛ محل نصب را روی برد پیدا کنید.'},
      {title:'قرار دادن آی‌سی روی شیار میانی',target:'#canvas3d',text:'روی سوراخ E10 در ردیف بالاییِ شیار میانی کلیک کنید. آی‌سی '+code+' از ستون ۱۰ تا ستون '+(10+count/2-1)+' قرار می‌گیرد؛ پایه '+count+' در E10 و پایه ۱ در F10 خواهد بود. روی خود سوراخ E10 کلیک کنید، نه روی بدنه برد.',action:'پس از قرارگیری آی‌سی، مرحله بعد را بزنید.'},
      {title:'اتصال تغذیه مثبت، پایه '+vcc,target:'#toolPalette',text:'ابزار «سیم رابط» را از نوار عمودی انتخاب کنید. سپس ابتدا سوراخ '+vccHole+' (پایه '+vcc+' آی‌سی) و بعد سوراخ rail-top-pos-1 (اولین سوراخ ریل مثبت قرمز در بالای برد) را کلیک کنید. این اتصال +5V را به پایه تغذیه می‌رساند.',action:'ترتیب کلیک: ابتدا پایه آی‌سی، سپس ریل مثبت.'},
      {title:'اتصال زمین، پایه '+gnd,target:'#toolPalette',text:'با ابزار سیم، ابتدا سوراخ '+gndHole+' (پایه '+gnd+') و سپس rail-bot-neg-1 (اولین سوراخ ریل منفی آبی در پایین برد) را کلیک کنید. این اتصال مسیر GND را کامل می‌کند.',action:'شماره پایه زمین را با پایه تغذیه اشتباه نگیرید.'}
    ];
    if(gate?.in?.length && Number.isInteger(gate.out)){
      const inputs=gate.in.map(pin=>({pin,hole:api.getIcPinHole(ic,pin)})), output=api.getIcPinHole(ic,gate.out);
      const m=output.match(/^([A-J])(\d+)$/), row=m[1], col=Number(m[2]), rEnd=row+(col+8), ledEnd=row+(col+10);
      list.push(
        {title:'قرار دادن ورودی‌های گیت اول',target:'#toolPalette',text:'ابزار «کلید ورودی منطقی 0/1» را انتخاب کنید و روی سوراخ‌های '+inputs.map(x=>'پایه '+x.pin+' ('+x.hole+')').join('، ')+' کلیک کنید. برای هر ورودی یک کلید نصب کنید. مقدار کلید با کلیک روی خود کلید بین صفر و یک تغییر می‌کند.',action:'کلیدها مستقیماً روی سوراخ ورودی نصب می‌شوند و سیم جداگانه لازم ندارند.'},
        {title:'ساخت مسیر خروجی با مقاومت و LED',target:'#toolPalette',text:'خروجی گیت اول، پایه '+gate.out+' در سوراخ '+output+' است. ابزار «مقاومت» را انتخاب کنید و دو سوراخ '+output+' و '+rEnd+' را کلیک کنید تا مقاومت سری نصب شود. سپس ابزار LED را انتخاب کنید و ابتدا '+rEnd+' (آند) و بعد '+ledEnd+' (کاتد) را کلیک کنید. در پایان ابزار سیم را انتخاب کرده و '+ledEnd+' را به rail-bot-neg-12 وصل کنید.',action:'مقاومت ۳۳۰ اهم را در مسیر خروجی نگه دارید تا LED بدون محدودکننده جریان وصل نشود.'},
        {title:'آزمایش جدول صحت',target:'#canvas3d',text:'ورودی‌های گیت '+gate.type+' را با کلیک روی کلیدهای نصب‌شده در '+inputs.map(x=>x.hole).join(' و ')+' تغییر دهید. خروجی را از روشن یا خاموش شدن LED بخوانید و همه حالت‌های صفر و یک را با جدول صحت مقایسه کنید.',action:'برای تغییر ورودی روی کلید سه‌بعدی کلیک کنید؛ ابزار حذف را فعال نکنید.'}
      );
    } else {
      list.push({title:'شناخت پایه‌های آی‌سی',target:'#canvas3d',text:'این مدل در شبیه‌ساز گیت ترکیبی ساده‌شده ندارد. تغذیه را مطابق پایه '+vcc+' (+VCC) و پایه '+gnd+' (GND) وصل کنید. برای پایه‌های عملکردی، شماره و نام هر پایه را از توضیح مدل و دیتاشیت قطعه بررسی کنید؛ به آن‌ها ورودی گیت فرضی نسبت ندهید.',action:'برای این قطعه مدار منطقی ساختگی پیشنهاد نمی‌شود.'});
    }
    list.push({title:'پایان راهنما',target:'#inspectorCard',text:'راهنمای '+spec.name+' تمام شد. وضعیت تغذیه و پیام‌های شبیه‌ساز را در کارت «وضعیت و راهنما» در ستون کناری بررسی کنید. ورودی‌های استفاده‌نشده را شناور رها نکنید.',action:'اکنون می‌توانید راهنما را ببندید و آزمایش را ادامه دهید.'});
    if(!board.hasRails||board.cols<30) list.unshift({title:'انتخاب برد مناسب',target:'#breadboardType',text:'برد فعلی ریل تغذیه یا فضای کافی برای مسیر پیشنهادی ندارد. از ستون کناری، بردبرد «۸۳۰ سوراخه (استاندارد آزمایشگاه)» را انتخاب کنید. تغییر نوع برد، چیدمان فعلی را پاک می‌کند.',action:'پس از تغییر برد، راهنما را از ابتدا اجرا کنید.'});
    return list;
  }

  function renderStep() {
    const s=steps[index];if(!s)return;body.replaceChildren();
    const count=document.createElement('div');count.className='logic-guide-step-count';count.textContent='مرحله '+(index+1)+' از '+steps.length;
    const h=document.createElement('h3');h.textContent=s.title;
    const p=document.createElement('p');p.textContent=s.text;
    const hint=document.createElement('div');hint.className='logic-guide-hint';hint.textContent=s.action;
    body.append(count,h,p,hint);progress.textContent=(index+1)+' / '+steps.length;
    back.disabled=index===0;next.disabled=false;next.textContent=index===steps.length-1?'پایان':'مرحله بعد';
    document.querySelectorAll('.logic-guide-target').forEach(x=>x.classList.remove('logic-guide-target'));
    const target=document.querySelector(s.target);if(target){target.classList.add('logic-guide-target');if(s.target!=='#canvas3d')target.scrollIntoView({block:'nearest',behavior:'smooth'});}
    if(s.title.startsWith('اتصال تغذیه')||s.title.startsWith('اتصال زمین'))api.setActiveTool('wire');
    if(s.title.startsWith('قرار دادن ورودی'))api.setActiveTool('switch');
    if(s.title.startsWith('ساخت مسیر خروجی'))api.setActiveTool('resistor');
  }
  function advance(){if(index<0)return;if(index>=steps.length-1){close();return;}index++;renderStep();}
  button.addEventListener('click',showPicker);overlay.querySelector('.logic-guide-close').addEventListener('click',close);
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  next.addEventListener('click',()=>{if(index<0)return;advance();});
  back.addEventListener('click',()=>{if(index>0){index--;renderStep();}else showPicker();});
  document.addEventListener('keydown',e=>{if(!overlay.hidden&&e.key==='Escape'){e.preventDefault();close();}});
}
})();