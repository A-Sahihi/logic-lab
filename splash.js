(() => {
  const video = document.getElementById('welcomeBackgroundVideo');
  if (!video) return;
  const sources = { desktop: 'assets/welcome-forest-fog.mp4', mobile: 'assets/splash/short.mp4' };
  const mobileQuery = window.matchMedia('(max-width: 760px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeSource = '';
  const syncSource = () => {
    const nextSource = mobileQuery.matches ? sources.mobile : sources.desktop;
    if (nextSource !== activeSource) {
      activeSource = nextSource;
      video.src = nextSource;
      video.load();
    }
    if (reducedMotion.matches) { video.pause(); return; }
    const playAttempt = video.play();
    if (playAttempt && typeof playAttempt.catch === 'function') playAttempt.catch(() => {});
  };
  video.addEventListener('error', () => video.classList.add('is-unavailable'));
  video.addEventListener('canplay', () => video.classList.remove('is-unavailable'));
  if (mobileQuery.addEventListener) mobileQuery.addEventListener('change', syncSource);
  else mobileQuery.addListener(syncSource);
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', syncSource);
  else reducedMotion.addListener(syncSource);
  syncSource();
})();
