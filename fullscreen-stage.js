// Full-screen controls for the Logic and DC 3D workspaces.
(() => {
  const CLASS = 'is-pseudo-fullscreen';
  const MOBILE_OVERRIDE = 'entry-notice-stage-fullscreen';
  const mobileViewport = window.matchMedia('(max-width: 760px), ((pointer: coarse) and (max-height: 560px) and (max-width: 1100px))');
  const targets = [
    { panelId: 'tab-simulator', stageSelector: '#boardStage' },
    { panelId: 'tab-dc', stageSelector: '#dcStageWrap' }
  ];
  const canNative = !!document.fullscreenEnabled && !!document.documentElement.requestFullscreen;

  const getPanel = panelId => document.getElementById(panelId);
  const isOn = panel => !!panel && (document.fullscreenElement === panel || panel.classList.contains(CLASS));

  function setMobileGateOverride(active) {
    document.documentElement.classList.toggle(MOBILE_OVERRIDE, active);
    const accessGate = document.getElementById('mobileAccessGate');
    if (!accessGate) return;
    if (active) {
      accessGate.hidden = true;
      document.documentElement.classList.remove('mobile-access-blocked');
      document.body.classList.remove('mobile-access-blocked');
      return;
    }
    const blocked = mobileViewport.matches;
    accessGate.hidden = !blocked;
    document.documentElement.classList.toggle('mobile-access-blocked', blocked);
    document.body.classList.toggle('mobile-access-blocked', blocked);
  }

  function sync() {
    targets.forEach(({ panelId, stageSelector }) => {
      const panel = getPanel(panelId);
      if (!panel) return;
      const stage = panel.querySelector(stageSelector);
      const on = isOn(panel);
      stage?.classList.toggle('is-fullscreen', on);
      panel.querySelectorAll('.fs-toggle-btn').forEach(btn => {
        btn.setAttribute('aria-pressed', String(on));
        btn.setAttribute('aria-label', on ? 'خروج از تمام صفحه' : 'تمام صفحه');
        btn.title = on ? 'خروج از تمام صفحه' : 'تمام صفحه';
        btn.textContent = on ? '⤡' : '⤢';
      });
    });
    const anyActive = targets.some(({ panelId }) => isOn(getPanel(panelId)));
    if (!anyActive && document.documentElement.classList.contains(MOBILE_OVERRIDE)) {
      setMobileGateOverride(false);
    }
  }

  function notifyResize() {
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }

  async function enter(panelId, options = {}) {
    const target = targets.find(item => item.panelId === panelId);
    const panel = target && getPanel(panelId);
    if (!panel || !panel.querySelector(target.stageSelector)) return false;
    if (isOn(panel)) return true;

    // Only the entry-notice choices may temporarily bypass the phone access gate.
    if (options.fromEntryNotice === true) setMobileGateOverride(true);

    const otherActive = targets.map(item => getPanel(item.panelId)).find(item => item && isOn(item));
    if (otherActive) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      otherActive.classList.remove(CLASS);
    }

    if (canNative && typeof panel.requestFullscreen === 'function') {
      try {
        await panel.requestFullscreen();
        sync();
        notifyResize();
        return true;
      } catch (_) {
        // Use the fixed-stage fallback when the browser denies native fullscreen.
      }
    }

    panel.classList.add(CLASS);
    sync();
    notifyResize();
    return true;
  }

  async function exit(panel) {
    if (document.fullscreenElement === panel) {
      await document.exitFullscreen().catch(() => {});
    }
    panel.classList.remove(CLASS);
    sync();
    notifyResize();
  }

  async function toggle(panel) {
    if (isOn(panel)) await exit(panel);
    else await enter(panel.id);
  }

  targets.forEach(({ panelId, stageSelector }) => {
    const panel = getPanel(panelId);
    const stage = panel?.querySelector(stageSelector);
    if (!panel || !stage || stage.querySelector('.fs-toggle-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fs-toggle-btn';
    btn.textContent = '⤢';
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => toggle(panel));
    stage.append(btn);
  });

  document.addEventListener('fullscreenchange', () => {
    targets.forEach(({ panelId }) => {
      const panel = getPanel(panelId);
      if (panel && document.fullscreenElement !== panel) panel.classList.remove(CLASS);
    });
    sync();
    notifyResize();
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    targets.forEach(({ panelId }) => {
      const panel = getPanel(panelId);
      if (panel?.classList.contains(CLASS)) {
        panel.classList.remove(CLASS);
        sync();
        notifyResize();
      }
    });
  });

  window.logicLabFullscreen = Object.freeze({ enter });
  sync();
})();
