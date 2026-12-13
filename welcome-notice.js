// One-time notice shown after the welcome gate closes (both themes).
// Tells the visitor about the music and full-screen options.
// "Do not show again" is stored in localStorage; every storage access is guarded.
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
        <button type="button" class="entry-notice-fullscreen" id="entryNoticeFullscreen" aria-pressed="false">
          <span aria-hidden="true">⛶</span>
          <span>فعال‌سازی حالت تمام‌صفحه</span>
        </button>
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
    const fullscreenLabel = fullscreen.querySelector('span:last-child');
    const fullscreenStatus = wrap.querySelector('#entryNoticeFullscreenStatus');

    const syncFullscreenButton = () => {
      const active = Boolean(document.fullscreenElement);
      fullscreen.setAttribute('aria-pressed', String(active));
      fullscreenLabel.textContent = active ? 'خروج از حالت تمام‌صفحه' : 'فعال‌سازی حالت تمام‌صفحه';
    };

    const toggleFullscreen = async () => {
      fullscreenStatus.textContent = '';
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else {
          fullscreenStatus.textContent = 'حالت تمام‌صفحه در این مرورگر پشتیبانی نمی‌شود.';
        }
      } catch (_) {
        fullscreenStatus.textContent = 'فعال‌سازی تمام‌صفحه انجام نشد؛ اجازهٔ مرورگر را بررسی کنید.';
      }
      syncFullscreenButton();
    };

    const close = () => {
      document.removeEventListener('fullscreenchange', syncFullscreenButton);
      if (wrap.querySelector('#entryNoticeNoShow').checked) writeDismissed();
      wrap.classList.add('is-leaving');
      setTimeout(() => wrap.remove(), 260);
    };

    fullscreen.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreenButton);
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
