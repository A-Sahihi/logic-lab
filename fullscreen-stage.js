// Full-screen toggle for the 3D workspaces.
// Desktop: native Fullscreen API on the whole tab (ribbon and tools stay visible).
// Phones and browsers without element fullscreen: CSS pseudo-fullscreen on the same element.
(() => {
  const CLASS = 'is-pseudo-fullscreen';
  const targets = [
    { panelId: 'tab-simulator', stageSelector: '#boardStage' },
    { panelId: 'tab-dc', stageSelector: '#dcStageWrap' }
  ];
  const canNative = !!document.documentElement.requestFullscreen;

  const isOn = panel => document.fullscreenElement === panel || panel.classList.contains(CLASS);

  function sync() {
    targets.forEach(({ panelId, stageSelector }) => {
      const panel = document.getElementById(panelId);
      if (!panel) return;
      const stage = panel.querySelector(stageSelector);
      const on = isOn(panel);
      // Keep the stage's fullscreen state explicit for controls rendered inside it.
      stage?.classList.toggle('is-fullscreen', on);
      panel.querySelectorAll('.fs-toggle-btn').forEach(btn => {
        btn.setAttribute('aria-pressed', String(on));
        btn.setAttribute('aria-label', on ? 'خروج از تمام صفحه' : 'تمام صفحه');
        btn.title = on ? 'خروج از تمام صفحه' : 'تمام صفحه';
        btn.textContent = on ? '⤡' : '⤢';
      });
    });
  }

  async function toggle(panel) {
    if (isOn(panel)) {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      panel.classList.remove(CLASS);
    } else if (canNative) {
      try {
        await panel.requestFullscreen();
      } catch (_) {
        panel.classList.add(CLASS);
      }
    } else {
      panel.classList.add(CLASS);
    }
    sync();
    // Let the 3D renderers measure their new size.
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }

  targets.forEach(({ panelId, stageSelector }) => {
    const panel = document.getElementById(panelId);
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
    // If the browser left fullscreen by itself (Esc), drop the pseudo class too.
    targets.forEach(({ panelId }) => {
      const panel = document.getElementById(panelId);
      if (panel && document.fullscreenElement !== panel) panel.classList.remove(CLASS);
    });
    sync();
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    targets.forEach(({ panelId }) => {
      const panel = document.getElementById(panelId);
      if (panel?.classList.contains(CLASS)) {
        panel.classList.remove(CLASS);
        sync();
        requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
      }
    });
  });

  sync();
})();
