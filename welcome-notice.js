// One-time notice shown after the welcome gate closes (both themes).
// Fullscreen choices here target only the selected 3D laboratory stage.
(() => {
  const KEY = 'logic-lab-entry-notice-dismissed-v1';
  const gate = document.getElementById('welcomeGate');
  if (!gate) return;

  const readDismissed = () => {
    try { return localStorage.getItem(KEY) === '1'; } catch (_) { return false; }
  };
  const writeDismissed = () => {
    try { localStorage.setItem(KEY, '1'); } catch (_) { /* private mode or blocked storage */ }
  };

  function show() {
    if (readDismissed() || document.getElementById('entryNotice')) return;
    const wrap = document.createElement('div');
    wrap.className = 'entry-notice-backdrop';
    wrap.id = 'entryNotice';
    wrap.innerHTML = `
      <section class="entry-notice" role="dialog" aria-modal="true" aria-label="پیام ورود">
        <p>برای تجربه‌ی متفاوت، از گزینه‌ی <strong>موسیقی</strong> و گزینه‌ی <strong>تمام صفحه</strong> استفاده نمایید.</p>
        <button type="button" class="entry-notice-fullscreen" id="entryNoticeFullscreen" aria-expanded="false" aria-controls="entryNoticeFullscreenChoices">
          <span aria-hidden="true">⛶</span>
          <span>انتخاب محیط تمام‌صفحه</span>
        </button>
        <div class="entry-notice-fullscreen-choices" id="entryNoticeFullscreenChoices" role="group" aria-label="انتخاب محیط سه‌بعدی" hidden>
          <button type="button" class="entry-notice-fullscreen-choice" data-fullscreen-target="tab-simulator">آزمایشگاه مدار منطقی</button>
          <button type="button" class="entry-notice-fullscreen-choice" data-fullscreen-target="tab-dc">آزمایشگاه مدار الکتریکی (DC)</button>
        </div>
        <p class="entry-notice-fullscreen-status" id="entryNoticeFullscreenStatus" role="status" aria-live="polite"></p>
        <label class="entry-notice-check">
          <input type="checkbox" id="entryNoticeNoShow" />
          <span>دیگر این پیام را نشان نده</span>
        </label>
        <button type="button" class="entry-notice-ok" id="entryNoticeOk">متوجه شدم</button>
      </section>`;
    document.body.append(wrap);

    const ok = wrap.querySelector('#entryNoticeOk');
    const fullscreen = wrap.querySelector('#entryNoticeFullscreen');
    const choices = wrap.querySelector('#entryNoticeFullscreenChoices');
    const fullscreenStatus = wrap.querySelector('#entryNoticeFullscreenStatus');
    const choiceButtons = [...choices.querySelectorAll('[data-fullscreen-target]')];

    const close = () => {
      if (wrap.querySelector('#entryNoticeNoShow').checked) writeDismissed();
      wrap.classList.add('is-leaving');
      setTimeout(() => wrap.remove(), 260);
    };

    fullscreen.addEventListener('click', () => {
      const expanded = choices.hidden;
      choices.hidden = !expanded;
      fullscreen.setAttribute('aria-expanded', String(expanded));
      fullscreenStatus.textContent = '';
      if (expanded) choiceButtons[0].focus();
    });

    choiceButtons.forEach(button => {
      button.addEventListener('click', async () => {
        const panelId = button.dataset.fullscreenTarget;
        const tabName = panelId === 'tab-dc' ? 'dc' : 'simulator';
        const tabButton = document.querySelector('.main-tabs .tab-btn[data-tab="' + tabName + '"]');
        const enterFullscreen = window.logicLabFullscreen?.enter;

        if (typeof enterFullscreen !== 'function') {
          fullscreenStatus.textContent = 'سامانهٔ تمام‌صفحه در دسترس نیست. صفحه را دوباره بارگذاری کنید.';
          return;
        }

        choiceButtons.forEach(item => { item.disabled = true; });
        fullscreenStatus.textContent = 'در حال آماده‌سازی محیط سه‌بعدی…';
        try {
          // Activate the selected lab first, then request fullscreen directly from this user action.
          if (tabButton) tabButton.click();
          const entered = await enterFullscreen(panelId, { fromEntryNotice: true });
          if (entered) {
            close();
          } else {
            fullscreenStatus.textContent = 'فعال‌سازی تمام‌صفحه انجام نشد؛ اجازهٔ مرورگر را بررسی کنید.';
            choiceButtons.forEach(item => { item.disabled = false; });
          }
        } catch (_) {
          fullscreenStatus.textContent = 'فعال‌سازی تمام‌صفحه انجام نشد؛ اجازهٔ مرورگر را بررسی کنید.';
          choiceButtons.forEach(item => { item.disabled = false; });
        }
      });
    });

    ok.addEventListener('click', close);
    wrap.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    requestAnimationFrame(() => ok.focus());
  }

  // The gate gets class "is-closed" once the visitor enters the site.
  const observer = new MutationObserver(() => {
    if (gate.classList.contains('is-closed')) {
      observer.disconnect();
      setTimeout(show, 450);
    }
  });
  observer.observe(gate, { attributes: true, attributeFilter: ['class'] });
})();
