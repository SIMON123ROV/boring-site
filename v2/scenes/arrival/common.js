/* Shared wiring: kinds of work, fullscreen, replay, resize. */
{
  window.KINDS = {
    LOGO: { name: 'Brand identity', short: 'LOGO' },
    '3D': { name: '3D', short: '3D' },
    WEB: { name: 'Website design', short: 'WEB' },
    BRAND: { name: 'Brand assets', short: 'BRAND' },
    WEBSITE: { name: 'Website', short: 'WEBSITE' },
    'DESIGN SYSTEM': { name: 'Design system', short: 'DESIGN SYSTEM' },
    ILLUSTRATION: { name: 'Illustration', short: 'ILLUSTRATION' },
    ALPHABET: { name: 'Alphabet', short: 'ALPHABET' }
  };
  window.phLabel = (k, n) => `CRYO · ${KINDS[k].name.toUpperCase()} · placeholder${n ? ' ' + n : ''}`;
  window.setPh = (el, text) => { const s = el.querySelector('span') || el; s.textContent = text; };

  window.wireStage = function (stage, { onReplay, onResize }) {
    const fsBtn = stage.querySelector('[data-fs]');
    const rpBtn = stage.querySelector('[data-replay]');
    const label = () => {
      const on = document.fullscreenElement === stage || stage.classList.contains('pfs');
      fsBtn.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
    };
    fsBtn.addEventListener('click', async e => {
      e.stopPropagation();
      if (document.fullscreenElement === stage) { document.exitFullscreen().catch(() => {}); return; }
      if (stage.classList.contains('pfs')) { stage.classList.remove('pfs'); document.body.style.overflow = ''; label(); return; }
      try {
        if (!stage.requestFullscreen) throw 0;
        await stage.requestFullscreen();
      } catch (_) {
        stage.classList.add('pfs'); document.body.style.overflow = 'hidden';
      }
      label();
    });
    document.addEventListener('fullscreenchange', label);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && stage.classList.contains('pfs')) { stage.classList.remove('pfs'); document.body.style.overflow = ''; label(); }
    });
    rpBtn.addEventListener('click', e => { e.stopPropagation(); onReplay(); });
    stage._replay = onReplay;
    for (const b of stage.querySelectorAll('.ctl button')) b.addEventListener('pointerdown', e => e.stopPropagation());
    const ro = new ResizeObserver(() => onResize(stage.clientWidth, stage.clientHeight));
    ro.observe(stage);
    onResize(stage.clientWidth, stage.clientHeight);
  };

  // Hides the hint once someone has interacted with a stage.
  window.hideHint = stage => { const h = stage.querySelector('.hint'); if (h) h.style.opacity = 0; };
}
