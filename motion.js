// Adds the music panel's open motion to every panel, drawer, menu and dialog on the site.
// It watches for elements becoming visible and plays one rise-in animation per opening.
(() => {
  const SELECTOR = [
    '[role="dialog"]:not(#welcomeGate):not(#musicPanel)',
    '[role="menu"]',
    '.theme-picker-menu',
    '.viewport-drawer',
    '.dc-component-drawer',
    '.dc-tool-drawer',
    '.dc-tool-panel',
    '.logic-float-panel',
    '.dc-bottom-content > *',
    '.dc-edu-card',
    '.tab-panel'
  ].join(',');
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wasVisible = new WeakMap();

  const isVisible = el => !!(el.offsetParent || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';

  function play(el) {
    if (reduce) return;
    el.classList.remove('gl-rise-in');
    void el.offsetWidth; // restart the animation
    el.classList.add('gl-rise-in');
    el.addEventListener('animationend', () => el.classList.remove('gl-rise-in'), { once: true });
  }

  function check(el) {
    if (!(el instanceof Element) || el.id === 'musicPanel' || el.closest('#musicPanel')) return;
    const candidates = el.matches(SELECTOR) ? [el] : [];
    el.querySelectorAll && candidates.push(...el.querySelectorAll(SELECTOR));
    candidates.forEach(c => {
      const now = isVisible(c);
      if (now && !wasVisible.get(c)) play(c);
      wasVisible.set(c, now);
    });
  }

  // Record the starting state so pages that open already show nothing extra.
  document.querySelectorAll(SELECTOR).forEach(c => wasVisible.set(c, isVisible(c)));

  const observer = new MutationObserver(records => {
    const seen = new Set();
    records.forEach(r => {
      const target = r.type === 'attributes' ? r.target : null;
      if (target && !seen.has(target)) { seen.add(target); check(target); }
      r.addedNodes && r.addedNodes.forEach(n => { if (n.nodeType === 1 && !seen.has(n)) { seen.add(n); check(n); } });
    });
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ['hidden', 'class', 'style'], childList: true, subtree: true });
})();
