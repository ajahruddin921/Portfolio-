/* ==========================================================================
   CINEMATIC PRELOADER
   Glowing dot -> AJAHRUDDIN -> cyber scramble -> PORTFOLIO -> smooth reveal
   ========================================================================== */

(function () {
  'use strict';

  const preloader = document.getElementById('preloader');
  const dot = document.getElementById('preloaderDot');
  const textEl = document.getElementById('preloaderText');
  const bar = document.getElementById('preloaderBar');
  const percentEl = document.getElementById('preloaderPercent');

  if (!preloader || !textEl) {
    document.body.classList.remove('is-loading');
    document.body.classList.add('hero-ready');
    return;
  }

  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function finishPreloader() {
    if (preloader.dataset.finished) return;
    preloader.dataset.finished = 'true';

    if (bar) bar.style.width = '100%';
    if (percentEl) percentEl.textContent = '100%';

    preloader.classList.add('is-done');
    document.body.classList.remove('is-loading');
    document.body.classList.add('hero-ready');
    window.dispatchEvent(new CustomEvent('preloader:complete'));

    window.setTimeout(() => {
      preloader.classList.add('is-hidden');
    }, 820);
  }

  if (prefersReduced) {
    textEl.textContent = 'PORTFOLIO';
    textEl.classList.add('is-visible');
    window.setTimeout(finishPreloader, 120);
    return;
  }

  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+<>_';
  const SOURCE_WORD = 'AJAHRUDDIN';
  const TARGET_WORD = 'PORTFOLIO';

  let progress = 0;
  const progressTimer = window.setInterval(() => {
    progress = Math.min(96, progress + Math.random() * 11 + 4);
    const rounded = Math.floor(progress);
    if (bar) bar.style.width = rounded + '%';
    if (percentEl) percentEl.textContent = String(rounded).padStart(2, '0') + '%';
  }, 110);

  function scrambleText(from, to, durationMs, onComplete) {
    const start = performance.now();
    const maxLen = Math.max(from.length, to.length);

    function frame(now) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const easeT = 1 - Math.pow(1 - t, 3);
      let out = '';

      for (let i = 0; i < maxLen; i++) {
        const targetChar = to[i] || '';
        const threshold = (i + 0.5) / maxLen;

        if (easeT >= threshold + 0.14) {
          out += targetChar;
        } else if (easeT >= threshold - 0.18) {
          out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        } else if (from[i]) {
          out += Math.random() > 0.35 ? from[i] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        } else {
          out += '';
        }
      }

      textEl.textContent = out;

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        textEl.textContent = to;
        if (typeof onComplete === 'function') onComplete();
      }
    }

    requestAnimationFrame(frame);
  }

  // Timeline:
  // 0ms: Glowing white dot pulses in pitch black
  // 420ms: Dot expands away and morphs into AJAHRUDDIN
  // 1180ms: Cyber letter-scramble morphs AJAHRUDDIN -> PORTFOLIO
  // 2150ms: Progress completes & slides/fades away into Hero
  window.setTimeout(() => {
    if (dot) dot.classList.add('is-expanded');
    textEl.textContent = SOURCE_WORD;
    textEl.classList.add('is-visible');
  }, 420);

  window.setTimeout(() => {
    textEl.classList.add('is-portfolio');
    scrambleText(SOURCE_WORD, TARGET_WORD, 780, () => {
      window.setTimeout(() => {
        window.clearInterval(progressTimer);
        finishPreloader();
      }, 280);
    });
  }, 1180);

  // Absolute safety timeout so page is never trapped
  window.setTimeout(() => {
    window.clearInterval(progressTimer);
    finishPreloader();
  }, 3800);
})();
