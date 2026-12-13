// Background music player. Tracks live in assets/music/<category>/ and are listed in
// assets/music/manifest.json (built by tools/build-music-manifest.cjs). Playback is random within a
// category: ایرانی / خارجی / بی‌کلام. Track titles are never shown.
(() => {
  const CATEGORIES = [
    { key: 'iranian', label: 'ایرانی' },
    { key: 'foreign', label: 'خارجی' },
    { key: 'instrumental', label: 'بی‌کلام' }
  ];
  const MANIFEST_URL = 'assets/music/manifest.json';
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const library = { iranian: [], foreign: [], instrumental: [] }; // object URLs
  let hasTracks = false;
  let category = null;   // active category key, or null when stopped
  let current = null;    // object URL now loaded
  let history = [];      // previously played URLs
  let anchor = null;
  let closeTimer = 0;

  const audio = new Audio();
  audio.preload = 'auto';

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const ICON = {
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14" /><path d="M19 6l-9 6 9 6z" /></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14" /><path d="M5 6l9 6-9 6z" /></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5l12 7-12 7z" /></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>'
  };

  // ---- Panel ------------------------------------------------------------------
  const panel = el('section', 'music-panel');
  panel.id = 'musicPanel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'پخش موسیقی');

  const head = el('div', 'music-head');
  const eq = el('span', 'music-eq');
  eq.innerHTML = '<i></i><i></i><i></i><i></i>';
  head.append(el('span', 'music-title', 'پخش موسیقی'), eq);
  const close = el('button', 'music-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'بستن');
  head.append(close);

  const cats = el('div', 'music-cats');
  cats.setAttribute('role', 'group');
  cats.setAttribute('aria-label', 'دسته‌بندی موسیقی');
  const catButtons = CATEGORIES.map(c => {
    const b = el('button', 'music-cat', c.label);
    b.type = 'button';
    b.dataset.cat = c.key;
    b.addEventListener('click', () => choose(c.key));
    cats.append(b);
    return b;
  });

  const status = el('p', 'music-status', 'یکی از دسته‌ها را انتخاب کنید.');
  status.setAttribute('aria-live', 'polite');

  const controls = el('div', 'music-controls');
  const makeBtn = (action, label, icon) => {
    const b = el('button', 'music-ctl music-ctl-' + action);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.append(el('span', 'music-ico'), el('span', 'music-ctl-label', label));
    b.querySelector('.music-ico').innerHTML = icon;
    return b;
  };
  const btnPrev = makeBtn('prev', 'قبلی', ICON.prev);
  const btnToggle = makeBtn('toggle', 'توقف موقت', ICON.pause);
  const btnStop = makeBtn('stop', 'توقف', ICON.stop);
  const btnNext = makeBtn('next', 'بعدی', ICON.next);
  controls.append(btnPrev, btnToggle, btnStop, btnNext);

  panel.append(head, cats, status, controls);
  document.body.append(panel);

  function setStatus(text) { status.textContent = text; }
  function isPlaying() { return !!current && !audio.paused; }

  function refreshUi() {
    const loaded = !!current;
    const playing = isPlaying();
    catButtons.forEach(b => {
      const on = b.dataset.cat === category;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
      b.disabled = !hasTracks;
    });
    panel.classList.toggle('is-playing', playing);
    btnToggle.querySelector('.music-ico').innerHTML = playing ? ICON.pause : ICON.play;
    btnToggle.querySelector('.music-ctl-label').textContent = playing ? 'توقف موقت' : 'ادامه';
    btnToggle.setAttribute('aria-label', playing ? 'توقف موقت' : 'ادامه');
    btnPrev.disabled = !loaded;
    btnNext.disabled = !loaded;
    btnToggle.disabled = !loaded;
    btnStop.disabled = !loaded;
    if (loaded) {
      const label = CATEGORIES.find(c => c.key === category)?.label || '';
      setStatus((playing ? 'در حال پخش · ' : 'متوقف شده · ') + label);
    }
  }

  function pickRandom(items, avoid) {
    const pool = items.length > 1 && avoid ? items.filter(v => v !== avoid) : items;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function playUrl(url, pushCurrent) {
    if (pushCurrent && current && current !== url) history.push(current);
    current = url;
    audio.src = url;
    // Interrupted plays (a quick click on another track) are ignored; real failures are handled by the 'error' event.
    audio.play().catch(() => {});
    refreshUi();
  }

  function choose(key) {
    category = key;
    history = [];
    const items = library[key];
    if (!items.length) {
      current = null;
      audio.pause();
      audio.removeAttribute('src');
      setStatus('برای دستهٔ «' + CATEGORIES.find(c => c.key === key).label + '» هنوز آهنگی اضافه نشده است.');
      refreshUi();
      return;
    }
    playUrl(pickRandom(items, null), false);
  }

  function next() {
    if (!category) return;
    const items = library[category];
    if (!items.length) return;
    playUrl(pickRandom(items, current), true);
  }

  function previous() {
    if (!current) return;
    if (history.length) playUrl(history.pop(), false);
    else { audio.currentTime = 0; audio.play().catch(() => {}); }
  }

  function togglePause() {
    if (!current) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    refreshUi();
  }

  function stop() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    current = null;
    category = null;
    history = [];
    setStatus(hasTracks ? 'یکی از دسته‌ها را انتخاب کنید.' : 'هنوز آهنگی به سایت اضافه نشده است.');
    refreshUi();
  }

  // Consecutive unplayable files: stop after one pass over the category so the player never loops forever.
  let skipStreak = 0;
  audio.addEventListener('playing', () => { skipStreak = 0; });
  audio.addEventListener('error', () => {
    if (!current || !category) return;
    const total = library[category].length;
    if (skipStreak >= total) { audio.pause(); setStatus('فایل‌های این دسته پخش نمی‌شوند.'); refreshUi(); return; }
    skipStreak++;
    next();
  });
  audio.addEventListener('ended', next);
  audio.addEventListener('play', refreshUi);
  audio.addEventListener('pause', refreshUi);

  btnPrev.addEventListener('click', previous);
  btnNext.addEventListener('click', next);
  btnToggle.addEventListener('click', togglePause);
  btnStop.addEventListener('click', stop);

  // ---- Track list from the site's manifest ----------------------------------------------
  const encodePath = p => p.split('/').map(encodeURIComponent).join('/');
  let loading = null;
  function loadTracks() {
    if (!loading) {
      loading = fetch(MANIFEST_URL, { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : {}))
        .catch(() => ({}))
        .then(data => {
          CATEGORIES.forEach(c => { library[c.key] = (Array.isArray(data[c.key]) ? data[c.key] : []).map(encodePath); });
          hasTracks = CATEGORIES.some(c => library[c.key].length > 0);
          refreshUi();
        });
    }
    return loading;
  }

  // ---- Open / close with motion -----------------------------------------------------
  function placePanel() {
    const rect = anchor ? anchor.getBoundingClientRect() : { left: window.innerWidth / 2, width: 0, bottom: 72 };
    const width = Math.min(360, window.innerWidth - 24);
    const top = Math.min(rect.bottom + 10, window.innerHeight - 200);
    const centre = rect.left + rect.width / 2;
    const left = Math.max(12, Math.min(centre - width / 2, window.innerWidth - width - 12));
    panel.style.width = width + 'px';
    panel.style.top = top + 'px';
    panel.style.left = left + 'px';
  }

  function isOpen() { return !panel.hidden && panel.classList.contains('is-open'); }

  function fullscreenHost() {
    return document.fullscreenElement || document.querySelector('.is-pseudo-fullscreen');
  }

  function mountPanelForCurrentView() {
    const host = fullscreenHost();
    const parent = host || document.body;
    if (panel.parentElement !== parent) parent.append(panel);
  }

  function open(fromButton) {
    clearTimeout(closeTimer);
    anchor = fromButton;
    // A native fullscreen element clips/hides everything outside its subtree.
    // Move the shared panel into that top-layer subtree before opening it.
    mountPanelForCurrentView();
    placePanel();
    panel.hidden = false;
    panel.classList.remove('is-closing');
    void panel.offsetWidth;
    panel.classList.add('is-open');
    document.querySelectorAll('[data-music-launch]').forEach(b => b.setAttribute('aria-expanded', String(b === fromButton)));
    loadTracks();
    refreshUi();
    setTimeout(() => (cats.querySelector('button:not([disabled])') || close).focus({ preventScroll: true }), reduceMotion ? 0 : 260);
  }

  function shut() {
    if (panel.hidden) return;
    panel.classList.remove('is-open');
    panel.classList.add('is-closing');
    document.querySelectorAll('[data-music-launch]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      panel.hidden = true;
      panel.classList.remove('is-closing');
      if (panel.parentElement !== document.body) document.body.append(panel);
    }, reduceMotion ? 0 : 320);
  }

  function toggle(button) { if (isOpen()) shut(); else open(button); }

  close.addEventListener('click', shut);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) shut(); });
  document.addEventListener('pointerdown', e => {
    if (!isOpen()) return;
    if (panel.contains(e.target) || e.target.closest?.('[data-music-launch]')) return;
    shut();
  });
  window.addEventListener('resize', () => { if (isOpen()) placePanel(); });

  // ---- Launcher: header button, icon only ----------------------------------------------
  function makeLauncher(cls) {
    const b = el('button', cls);
    b.type = 'button';
    b.dataset.musicLaunch = '1';
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-label', 'موسیقی');
    b.title = 'موسیقی';
    b.innerHTML = ICON.note;
    b.addEventListener('click', () => toggle(b));
    return b;
  }

  const topbar = document.querySelector('.topbar');
  if (topbar) {
    const launch = makeLauncher('music-launch music-launch-icon');
    launch.id = 'musicBtn';
    topbar.insertBefore(launch, topbar.querySelector('.theme-picker') || null);
  }

  // Fullscreen-only music shortcuts inside both 3D stages. These use the same
  // launcher factory, so they open/close the existing shared music panel.
  [
    { selector: '#tab-simulator #boardStage', id: 'logicStageMusicBtn' },
    { selector: '#tab-dc #dcStageWrap', id: 'dcStageMusicBtn' }
  ].forEach(({ selector, id }) => {
    const stage = document.querySelector(selector);
    if (!stage || stage.querySelector('.music-stage-launch')) return;
    const launch = makeLauncher('music-launch music-launch-icon music-stage-launch');
    launch.id = id;
    stage.append(launch);
  });

  loadTracks();
  refreshUi();
})();
