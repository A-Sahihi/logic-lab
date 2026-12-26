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
    '<footer class="logic-guide-footer"><span class="logic-guide-progress" aria-live="polite"></span><div class="logic-guide-actions"><button type="button" class="logic-guide-back" disabled>مرحله قبل</button><button type="button" class="logic-guide-next">مرحله بعد</button></div></footer>',
    '</section>'
  ].join('');
  stage.append(overlay);
  const body=overlay.querySelector('.logic-guide-body'), progress=overlay.querySelector('.logic-guide-progress');
  const back=overlay.querySelector('.logic-guide-back'), next=overlay.querySelector('.logic-guide-next');
  let selected=null, steps=[], index=-1, furthestIndex=0, repairingProgress=false, previousFocus=null;

  function close() {
    if (overlay.hidden) return;
    overlay.hidden=true; overlay.classList.remove('is-picker'); document.body.classList.remove('logic-guide-open');
    document.querySelectorAll('.logic-guide-target').forEach(x=>x.classList.remove('logic-guide-target'));
    if(previousFocus?.focus) previousFocus.focus({preventScroll:true});
  }
  let baselineIcIds = new Set(), selectedIcId = null, autoAdvanceLock = false;
  function getSelectedIc() {
    const board = api.boardState();
    if (selectedIcId) {
      const current = board.ics.find(ic => ic.id === selectedIcId && ic.type === selected);
      if (current) return current;
      selectedIcId = null;
    }
    const added = board.ics.filter(ic => ic.type === selected && !baselineIcIds.has(ic.id));
    if (added.length) {
      selectedIcId = added[added.length - 1].id;
      return added[added.length - 1];
    }
    return null;
  }
  function showPicker() {
    previousFocus=document.activeElement; body.replaceChildren(); overlay.classList.add('is-picker');
    const intro=document.createElement('p'); intro.className='logic-guide-intro';
    intro.textContent='آی‌سی مورد آزمایش را انتخاب کنید. راهنما محل پایه‌ها را با توجه به جای واقعی قطعه روی برد محاسبه می‌کند.';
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
      selected=select.value;
      const board=api.boardState();
      baselineIcIds=new Set(board.ics.map(ic=>ic.id));
      const existing=board.ics.filter(ic=>ic.type===selected);
      selectedIcId=existing.length?existing[existing.length-1].id:null;
      api.setIcType(selected); api.setActiveTool('ic');
      steps=buildSteps(selected); index=0; furthestIndex=0; repairingProgress=false; renderStep();
      checkAutoAdvance();
    });
    body.append(intro,search,select,desc);
    const actions=overlay.querySelector('.logic-guide-actions');
    actions.replaceChildren(start);
    progress.textContent='';
    back.hidden=true; next.hidden=true;
    overlay.hidden=false;document.body.classList.add('logic-guide-open');search.focus();
  }

  function buildSteps(code) {
    const spec=specs[code], count=spec.pins||14, vcc=spec.vccPin||count, gnd=spec.gndPin||count/2;
    const gate=spec.gates?.[0], list=[];
    const board=api.getBoardConfig();
    if(!board.hasRails || board.cols<30) {
      list.push({
        title:'آماده‌سازی برد تغذیه‌دار',
        target:'#breadboardType',
        text:'برای این راهنمای سیم‌کشی، بردی با ریل مثبت و منفی و حداقل ۳۰ ستون لازم است. برد فعلی این شرایط را ندارد؛ از فهرست نوع برد، برد مناسب دارای ریل تغذیه را انتخاب کنید.',
        action:'پس از آماده شدن برد، راهنما به مرحله نصب آی‌سی می‌رود.',
        done:()=>{const cfg=api.getBoardConfig();return cfg.hasRails&&cfg.cols>=30;}
      });
    }
    list.push({
      title:'قرار دادن آی‌سی روی برد',
      target:'#canvas3d',
      text:()=>{const ic=getSelectedIc();return ic?'آی‌سی '+code+' در ستون '+ic.startCol+' نصب شده است. پایه ۱ در '+api.getIcPinHole(ic,1)+' و پایه '+count+' در '+api.getIcPinHole(ic,count)+' قرار دارد.':'ابزار آی‌سی فعال است. روی یکی از سوراخ‌های ردیف E یا F در محل دلخواه کلیک کنید تا آی‌سی '+code+' نصب شود. راهنما پس از تشخیص محل واقعی نصب، شماره و مختصات پایه‌ها را به‌روزرسانی می‌کند.';},
      action:'پس از نصب صحیح آی‌سی، این مرحله خودکار تکمیل می‌شود.',
      done:()=>!!getSelectedIc()
    });
    list.push({
      title:'اتصال تغذیه مثبت، پایه '+vcc,
      target:'#toolPalette',
      text:()=>{const ic=getSelectedIc();return ic?'پایه '+vcc+' آی‌سی در سوراخ '+api.getIcPinHole(ic,vcc)+' است. ابزار سیم را انتخاب کنید و آن سوراخ را به یکی از سوراخ‌های ریل مثبت قرمز (مانند rail-top-pos-1) وصل کنید.':'ابتدا آی‌سی را روی برد نصب کنید.';},
      action:'تشخیص اتصال از روی دو سر سیم و پایه واقعی آی‌سی انجام می‌شود.',
      done:()=>{const ic=getSelectedIc();if(!ic)return false;const hole=api.getIcPinHole(ic,vcc);return api.boardState().wires.some(w=>(w.from===hole&&/^rail-(top|bot)-pos-\d+$/.test(w.to))||(w.to===hole&&/^rail-(top|bot)-pos-\d+$/.test(w.from)));}
    });
    list.push({
      title:'اتصال زمین، پایه '+gnd,
      target:'#toolPalette',
      text:()=>{const ic=getSelectedIc();return ic?'پایه '+gnd+' آی‌سی در سوراخ '+api.getIcPinHole(ic,gnd)+' است. با ابزار سیم، این پایه را به یکی از سوراخ‌های ریل منفی آبی (مانند rail-bot-neg-1) وصل کنید.':'ابتدا آی‌سی را روی برد نصب کنید.';},
      action:'اتصال باید مستقیماً از پایه GND به یکی از سوراخ‌های ریل منفی باشد.',
      done:()=>{const ic=getSelectedIc();if(!ic)return false;const hole=api.getIcPinHole(ic,gnd);return api.boardState().wires.some(w=>(w.from===hole&&/^rail-(top|bot)-neg-\d+$/.test(w.to))||(w.to===hole&&/^rail-(top|bot)-neg-\d+$/.test(w.from)));}
    });
    if(gate?.in?.length && Number.isInteger(gate.out)) {
      const inputStep={
        title:'ورودی‌های گیت اول (اختیاری)',
        target:'#toolPalette',
        optional:true,
        skipped:false,
        text:()=>{const ic=getSelectedIc();if(!ic)return 'ابتدا آی‌سی را روی برد نصب کنید.';return 'اگر می‌خواهید از کلیدهای آماده استفاده کنید، ابزار «کلید ورودی منطقی 0/1» را از نوار ابزار انتخاب کنید و روی سوراخ‌های '+gate.in.map(pin=>'پایه '+pin+' ('+api.getIcPinHole(ic,pin)+')').join('، ')+' کلید نصب کنید. اگر ترجیح می‌دهید ورودی‌ها را با سیم‌کشی یا روش دیگری بسازید، این مرحله را رد کنید.';},
        action:'نصب کلید اجباری نیست؛ با «رد کردن این مرحله» مستقیم به راهنمای مرحله بعد می‌روید.',
        done:()=>{if(inputStep.skipped)return true;const ic=getSelectedIc();if(!ic)return false;const holes=gate.in.map(pin=>api.getIcPinHole(ic,pin));return holes.every(h=>api.boardState().switches.some(sw=>sw.hole===h));}
      };
      list.push(inputStep);
      list.push({
        title:'اتصال مقاومت به خروجی گیت',
        target:'#toolPalette',
        text:()=>{const ic=getSelectedIc();if(!ic)return 'ابتدا آی‌سی را روی برد نصب کنید.';const out=api.getIcPinHole(ic,gate.out),m=out.match(/^([A-J])(\d+)$/);if(!m)return 'مختصات پایه خروجی قابل محاسبه نیست.';const col=Number(m[2]),cfg=api.getBoardConfig();let end;if(col+8<=cfg.cols)end=m[1]+(col+8);else if(col-8>=1)end=m[1]+(col-8);else return 'برای این محل نصب، فضای کافی برای مقاومت در ردیف خروجی وجود ندارد. آی‌سی را در ستون دیگری قرار دهید.';return 'خروجی گیت اول، پایه '+gate.out+' در سوراخ '+out+' است. ابزار مقاومت را انتخاب کنید و مقاومت را بین '+out+' و '+end+' نصب کنید.';},
        action:'اتصال مقاومت باید از پایه خروجی واقعی آی‌سی شروع شود.',
        done:()=>{const ic=getSelectedIc();if(!ic)return false;const out=api.getIcPinHole(ic,gate.out),m=out.match(/^([A-J])(\d+)$/);if(!m)return false;const col=Number(m[2]),cfg=api.getBoardConfig(),end=col+8<=cfg.cols?m[1]+(col+8):col-8>=1?m[1]+(col-8):null;if(!end)return false;return api.boardState().resistors.some(r=>(r.holeA===out&&r.holeB===end)||(r.holeB===out&&r.holeA===end));}
      });
      list.push({
        title:'نصب LED و اتصال به زمین',
        target:'#toolPalette',
        text:()=>{const ic=getSelectedIc();if(!ic)return 'ابتدا آی‌سی را روی برد نصب کنید.';const out=api.getIcPinHole(ic,gate.out),m=out.match(/^([A-J])(\d+)$/);if(!m)return 'مختصات خروجی قابل محاسبه نیست.';const col=Number(m[2]),cfg=api.getBoardConfig();let rEnd,ledEnd;if(col+10<=cfg.cols){rEnd=m[1]+(col+8);ledEnd=m[1]+(col+10);}else if(col-10>=1){rEnd=m[1]+(col-8);ledEnd=m[1]+(col-10);}else return 'فضای کافی برای LED کنار خروجی وجود ندارد.';return 'مقاومت در مسیر '+out+' تا '+rEnd+' قرار می‌گیرد. ابزار LED را انتخاب کنید: آند را در '+rEnd+' و کاتد را در '+ledEnd+' قرار دهید؛ سپس با ابزار سیم، '+ledEnd+' را به ریل منفی آبی مانند rail-bot-neg-12 وصل کنید.';},
        action:'برای تکمیل این مرحله، LED با جهت صحیح و سیم برگشت به ریل منفی لازم است.',
        done:()=>{const ic=getSelectedIc();if(!ic)return false;const out=api.getIcPinHole(ic,gate.out),m=out.match(/^([A-J])(\d+)$/);if(!m)return false;const col=Number(m[2]),cfg=api.getBoardConfig();let rEnd,ledEnd;if(col+10<=cfg.cols){rEnd=m[1]+(col+8);ledEnd=m[1]+(col+10);}else if(col-10>=1){rEnd=m[1]+(col-8);ledEnd=m[1]+(col-10);}else return false;const b=api.boardState();const led=b.leds.some(l=>l.anode===rEnd&&l.cathode===ledEnd);const ground=b.wires.some(w=>(w.from===ledEnd&&/^rail-(top|bot)-neg-\d+$/.test(w.to))||(w.to===ledEnd&&/^rail-(top|bot)-neg-\d+$/.test(w.from)));return led&&ground;}
      });
      list.push({
        title:'آزمایش جدول صحت',
        target:'#canvas3d',
        text:()=>{const ic=getSelectedIc();return ic?'ورودی‌های گیت '+gate.type+' را با کلیک روی کلیدهای '+gate.in.map(pin=>api.getIcPinHole(ic,pin)).join(' و ')+' تغییر دهید و خروجی پایه '+gate.out+' را بررسی کنید. این مرحله برای مشاهده و آزمایش است؛ با تغییر مقدار کلیدها، وضعیت خروجی و LED تغییر می‌کند.':'آی‌سی موردنظر روی برد پیدا نشد.';},
        action:'برای این مرحله کنترل دستی «مرحله بعد» حفظ شده است.',
        done:()=>false
      });
    } else {
      list.push({
        title:'شناخت پایه‌های آی‌سی',
        target:'#canvas3d',
        text:()=>{const ic=getSelectedIc();return ic?'پایه تغذیه مثبت '+vcc+' در '+api.getIcPinHole(ic,vcc)+' و پایه زمین '+gnd+' در '+api.getIcPinHole(ic,gnd)+' قرار دارد. برای پایه‌های عملکردی، شماره و نام پایه را از دیتاشیت بررسی کنید.':'ابتدا آی‌سی را نصب کنید.';},
        action:'این مدل در شبیه‌ساز گیت ترکیبی ساده‌شده ندارد.',
        done:()=>false
      });
    }
    list.push({title:'پایان راهنما',target:'#inspectorCard',text:()=> 'راهنمای '+spec.name+' تمام شد. وضعیت تغذیه و پیام‌های شبیه‌ساز را بررسی کنید و ورودی‌های استفاده‌نشده را شناور رها نکنید.',action:'آزمایش را می‌توانید روی برد ادامه دهید.',done:()=>false});
    return list;
  }

  function renderStep() {
    const s=steps[index];if(!s)return;
    overlay.classList.remove('is-picker');
    const textValue=typeof s.text==='function'?s.text():s.text;
    body.replaceChildren();
    const count=document.createElement('div');count.className='logic-guide-step-count';count.textContent='مرحله '+(index+1)+' از '+steps.length;
    const h=document.createElement('h3');h.textContent=s.title;
    const p=document.createElement('p');p.textContent=textValue;
    const hint=document.createElement('div');hint.className='logic-guide-hint';hint.textContent=s.action;
    body.append(count,h,p,hint);progress.textContent=(index+1)+' / '+steps.length;
    const actions=overlay.querySelector('.logic-guide-actions');
    back.hidden=false;next.hidden=false;
    if(s.optional) {
      const skip=document.createElement('button');
      skip.type='button';skip.className='logic-guide-next logic-guide-skip';
      skip.textContent='رد کردن این مرحله';
      skip.addEventListener('click',()=>{s.skipped=true;advance();});
      actions.replaceChildren(back,skip,next);
    } else actions.replaceChildren(back,next);
    back.disabled=index===0;next.disabled=index===steps.length-1;next.textContent=index===steps.length-1?'آخرین مرحله':'مرحله بعد';
    document.querySelectorAll('.logic-guide-target').forEach(x=>x.classList.remove('logic-guide-target'));
    const target=document.querySelector(s.target);if(target){target.classList.add('logic-guide-target');if(s.target!=='#canvas3d')target.scrollIntoView({block:'nearest',behavior:'smooth'});}
    // Steps after the initial IC choice are instructional only.
    // The user chooses every subsequent tool from the toolbar.
  }
  function checkAutoAdvance() {
    if(overlay.hidden||index<0||autoAdvanceLock)return;

    // Re-check every verifiable step the user has already reached.
    // If a part was removed, return to the earliest step that needs repair.
    for(let i=0;i<furthestIndex;i++) {
      const prior=steps[i];
      if(prior && typeof prior.done==='function' && !prior.done()) {
        repairingProgress=true;
        if(index!==i) { index=i; renderStep(); }
        return;
      }
    }

    // Resume the saved frontier only after a detected regression is repaired.
    if(repairingProgress && index<furthestIndex) {
      repairingProgress=false;
      index=furthestIndex;
      renderStep();
      return;
    }
    if(repairingProgress) repairingProgress=false;

    const step=steps[index];
    if(!step||typeof step.done!=='function'||!step.done())return;
    if(index>=steps.length-1)return;
    autoAdvanceLock=true;
    window.setTimeout(()=>{
      if(!overlay.hidden&&steps[index]===step) {
        index++;
        furthestIndex=Math.max(furthestIndex,index);
        renderStep();
      }
      autoAdvanceLock=false;
    },180);
  }

  function advance(){
    if(index<0||index>=steps.length-1)return;
    if(steps[index]?.optional)steps[index].skipped=true;
    index++;
    furthestIndex=Math.max(furthestIndex,index);
    renderStep();
  }
  button.addEventListener('click',showPicker);overlay.querySelector('.logic-guide-close').addEventListener('click',close);
  window.addEventListener('logiclab:board-updated',checkAutoAdvance);
  next.addEventListener('click',()=>{if(index<0)return;advance();});
  back.addEventListener('click',()=>{if(index>0){index--;renderStep();}else showPicker();});
}
})();