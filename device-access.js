(() => {
  'use strict';

  const mobileViewport = window.matchMedia('(max-width: 760px), ((pointer: coarse) and (max-height: 560px) and (max-width: 1100px))');
  const accessGate = document.getElementById('mobileAccessGate');
  const guideToggle = document.getElementById('mobileAccessGuideToggle');
  const guidePanel = document.getElementById('mobileAccessGuide');

  if (!accessGate || !guideToggle || !guidePanel) return;

  const setGuideExpanded = (expanded) => {
    guidePanel.hidden = !expanded;
    guideToggle.setAttribute('aria-expanded', String(expanded));
    guideToggle.textContent = expanded ? 'بستن راهنما' : 'نمایش راهنما';
  };

  const syncMobileAccess = () => {
    const isMobile = mobileViewport.matches;
    accessGate.hidden = !isMobile;
    document.documentElement.classList.toggle('mobile-access-blocked', isMobile);
    document.body.classList.toggle('mobile-access-blocked', isMobile);

    if (!isMobile) {
      setGuideExpanded(false);
    }
  };

  guideToggle.addEventListener('click', () => {
    setGuideExpanded(guidePanel.hidden);
  });

  if (typeof mobileViewport.addEventListener === 'function') {
    mobileViewport.addEventListener('change', syncMobileAccess);
  } else {
    mobileViewport.addListener(syncMobileAccess);
  }

  syncMobileAccess();
})();
