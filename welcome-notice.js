// One-time notice shown after the welcome gate closes (both themes).
// Tells the visitor about the music and full-screen buttons.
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
      <section class="entry-notice" role="dialog" aria-modal="true" aria-labelledby="entryNoticeTitle">
        <h2 id="entryNoticeTitle">برای تجربه‌ی بهتر</h2>
        <p>برای تجربه‌ی بهتر می‌توانید از گزینه‌ی <strong>موسیقی</strong> و گزینه‌ی <strong>تمام صفحه</strong> استفاده کنید.</p>
        <label class="entry-notice-check">
          <input type="checkbox" id="entryNoticeNoShow" />
          <span>دیگر این پیام را نشان نده</span>
        </label>
        <button type="button" class="entry-notice-ok" id="entryNoticeOk">متوجه شدم</button>
      </section>`;
    document.body.append(wrap);
    const ok = wrap.querySelector('#entryNoticeOk');
    const close = () => {
      if (wrap.querySelector('#entryNoticeNoShow').checked) writeDismissed();
      wrap.classList.add('is-leaving');
      setTimeout(() => wrap.remove(), 260);
    };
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
