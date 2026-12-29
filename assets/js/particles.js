/* ==========================================================================
   ULTRA-FINE NATURAL GRAYSCALE PARTICLE PORTRAIT ENGINE
   - Tight 2.6px–3.0px sampling grid directly in screen coordinates
   - Crisp sand-like circular micro-dots (0.6px–1.18px radius max)
   - Direct natural grayscale luminance rgb(v, v, v) — zero white blowout
   - 20 batched grayscale buckets for locked 60–120 FPS performance
   - Pixel-aligned ~30% monochrome underlay feathered into #050505
   - Gentle hover / click / touch-drag displacement with soft spring-back
   - Zero distortion when idle (whisper-subtle living shimmer only)
   - Scroll-linked dispersion scatter + underlay fade
   ========================================================================== */

(function () {
  'use strict';

  const canvas = document.getElementById('particleCanvas');
  const stage = document.getElementById('heroCanvasWrap');
  const hero = document.getElementById('hero');
  const underlay = document.getElementById('portraitUnderlay');
  if (!canvas || !stage || !hero) return;

  const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
  if (!ctx) return;

  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PORTRAIT_SRC = 'portrait.jpg';
  const TWO_PI = Math.PI * 2;
  const BUCKET_COUNT = 20;

  // Natural grayscale buckets spanning real photo tones (dark shadow -> crisp highlight)
  // No artificial floor, no white clipping — preserves eyes, brows, nose, lips & jawline.
  const BUCKET_STYLES = [];
  for (let b = 0; b < BUCKET_COUNT; b++) {
    const t = b / (BUCKET_COUNT - 1);
    const v = Math.round(24 + t * 208); // rgb(24,24,24) .. rgb(232,232,232)
    const alpha = 0.56 + t * 0.36;      // subtle natural density without overexposure
    BUCKET_STYLES.push({ v, alpha });
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let isStackedMobile = false;

  // Pre-allocated Float32Array physics state (GC-free 120 FPS)
  let count = 0;
  let pxArr = new Float32Array(0);
  let pyArr = new Float32Array(0);
  let oxArr = new Float32Array(0);
  let oyArr = new Float32Array(0);
  let vxArr = new Float32Array(0);
  let vyArr = new Float32Array(0);
  let dxArr = new Float32Array(0);
  let dyArr = new Float32Array(0);
  let radArr = new Float32Array(0);
  let phaseArr = new Float32Array(0);
  let bucketLists = Array.from({ length: BUCKET_COUNT }, () => []);

  // Compact pre-allocated glow trail for interactive touch/pointer drag
  const MAX_TRAIL = 56;
  const trailX = new Float32Array(MAX_TRAIL);
  const trailY = new Float32Array(MAX_TRAIL);
  const trailVX = new Float32Array(MAX_TRAIL);
  const trailVY = new Float32Array(MAX_TRAIL);
  const trailLife = new Float32Array(MAX_TRAIL);
  const trailRad = new Float32Array(MAX_TRAIL);
  let trailCursor = 0;
  let trailActiveCount = 0;

  // Subtle ripple ring on tap/click
  const MAX_WAVES = 3;
  const waveX = new Float32Array(MAX_WAVES);
  const waveY = new Float32Array(MAX_WAVES);
  const waveR = new Float32Array(MAX_WAVES);
  const waveLife = new Float32Array(MAX_WAVES);
  let waveCursor = 0;

  let loadedImage = null;
  let rafId = null;
  let lastTime = 0;
  let isHeroVisible = true;
  let scrollProgress = 0;
  let entryBurst = document.body.classList.contains('is-loading') && !prefersReduced ? 0.85 : 0;
  let targetEntry = 0;
  let elapsedTime = 0;
  let resizeTimer = null;
  let lastWidth = 0;
  let lastHeight = 0;

  let portraitRect = { x: 0, y: 0, w: 0, h: 0 };

  const pointer = {
    x: -9999,
    y: -9999,
    vx: 0,
    vy: 0,
    active: false,
    isTouch: false,
    radius: 78,
  };

  function getSettings() {
    const vw = window.innerWidth;
    if (vw <= 600) {
      return {
        isMobile: true,
        dprCap: 2,
        step: 2.6,              // tight pixel sampling step (2–3px)
        minRad: 0.60,           // ultra-fine sand-like micro-dots
        maxRad: 1.04,
        repelRadius: 56,
        underlayOpacity: 0.31,  // ~31% crisp monochrome portrait underlay
        fadeStartY: 0.64,
        fadeEndY: 0.86,
      };
    }
    if (vw <= 1024) {
      return {
        isMobile: true,
        dprCap: 2,
        step: 2.8,
        minRad: 0.62,
        maxRad: 1.10,
        repelRadius: 68,
        underlayOpacity: 0.30,
        fadeStartY: 0.64,
        fadeEndY: 0.88,
      };
    }
    return {
      isMobile: false,
      dprCap: 2,
      step: 3.0,
      minRad: 0.64,
      maxRad: 1.18,
      repelRadius: 88,
      underlayOpacity: 0.29,
      fadeStartY: 0.70,
      fadeEndY: 0.97,
    };
  }

  function computePortraitRect(imgAspect) {
    if (isStackedMobile) {
      const drawH = height * 1.18;
      const drawW = drawH * imgAspect;
      const maxW = width * 1.08;
      let finalW = drawW;
      let finalH = drawH;
      if (finalW > maxW) {
        finalW = maxW;
        finalH = finalW / imgAspect;
      }
      const x = (width - finalW) * 0.5;
      const y = Math.max(-finalH * 0.04, (height - finalH * 0.78) * 0.25);
      return { x, y, w: finalW, h: finalH };
    }

    let drawH = height * 0.98;
    let drawW = drawH * imgAspect;
    const maxW = width * 0.56;
    if (drawW > maxW) {
      drawW = maxW;
      drawH = drawW / imgAspect;
    }
    const x = width * 0.69 - drawW * 0.5;
    const y = (height - drawH) * 0.5 + 14;
    return { x, y, w: drawW, h: drawH };
  }

  function syncUnderlayRect(settings) {
    if (!underlay) return;
    underlay.style.left = portraitRect.x.toFixed(1) + 'px';
    underlay.style.top = portraitRect.y.toFixed(1) + 'px';
    underlay.style.width = portraitRect.w.toFixed(1) + 'px';
    underlay.style.height = portraitRect.h.toFixed(1) + 'px';
    underlay.dataset.baseOpacity = String(settings.underlayOpacity);
    applyUnderlayOpacity();
  }

  function applyUnderlayOpacity() {
    if (!underlay) return;
    const base = parseFloat(underlay.dataset.baseOpacity || '0.30');
    const disperseFade = Math.max(0, 1 - scrollProgress * 1.2) * Math.max(0, 1 - entryBurst * 1.1);
    underlay.style.opacity = (base * disperseFade).toFixed(3);
  }

  function allocateArrays(n) {
    count = n;
    pxArr = new Float32Array(n);
    pyArr = new Float32Array(n);
    oxArr = new Float32Array(n);
    oyArr = new Float32Array(n);
    vxArr = new Float32Array(n);
    vyArr = new Float32Array(n);
    dxArr = new Float32Array(n);
    dyArr = new Float32Array(n);
    radArr = new Float32Array(n);
    phaseArr = new Float32Array(n);
    bucketLists = Array.from({ length: BUCKET_COUNT }, () => []);
  }

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    const newW = Math.max(300, Math.floor(rect.width));
    const newH = Math.max(280, Math.floor(rect.height));

    // Ignore minor mobile address-bar height churn
    if (
      loadedImage &&
      Math.abs(newW - lastWidth) < 4 &&
      Math.abs(newH - lastHeight) < 36 &&
      count > 0
    ) {
      return;
    }

    lastWidth = newW;
    lastHeight = newH;
    width = newW;
    height = newH;
    isStackedMobile = window.innerWidth <= 1024;

    const settings = getSettings();
    dpr = Math.min(window.devicePixelRatio || 1, settings.dprCap);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    pointer.radius = settings.repelRadius;

    if (loadedImage) {
      buildParticlesFromImage(loadedImage, settings);
    } else {
      buildFallbackPortrait(settings);
    }
  }

  function buildParticlesFromImage(img, settings) {
    const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    portraitRect = computePortraitRect(imgAspect);
    syncUnderlayRect(settings);

    // Sample directly at target screen step (2.6px–3.0px) for exact 1:1 likeness
    const sampleW = Math.max(88, Math.round(portraitRect.w / settings.step));
    const sampleH = Math.max(100, Math.round(portraitRect.h / settings.step));

    const off = document.createElement('canvas');
    off.width = sampleW;
    off.height = sampleH;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;

    offCtx.fillStyle = '#000000';
    offCtx.fillRect(0, 0, sampleW, sampleH);
    offCtx.drawImage(img, 0, 0, sampleW, sampleH);

    let imgData;
    try {
      imgData = offCtx.getImageData(0, 0, sampleW, sampleH).data;
    } catch (err) {
      buildFallbackPortrait(settings);
      return;
    }

    const cellW = portraitRect.w / sampleW;
    const cellH = portraitRect.h / sampleH;
    const temp = [];

    for (let y = 0; y < sampleH; y++) {
      const v = y / sampleH;
      if (v > settings.fadeEndY) continue;

      const bottomFade =
        v > settings.fadeStartY
          ? Math.max(0, 1 - (v - settings.fadeStartY) / (settings.fadeEndY - settings.fadeStartY))
          : 1;

      // Subtle staggered grain offset on alternating rows avoids harsh scanlines
      const rowShift = (y & 1) * 0.42;

      for (let x = 0; x < sampleW; x++) {
        const u = x / sampleW;
        const sideDist = Math.abs(u * 2 - 1);
        const sideFade = sideDist > 0.80 ? Math.max(0, 1 - (sideDist - 0.80) / 0.20) : 1;

        const idx = (y * sampleW + x) * 4;
        // True natural grayscale luminance of portrait.jpg (no blowout clipping!)
        const rawLum = 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
        const lum = rawLum * bottomFade * sideFade;

        // Skip only near-black background pixels
        if (lum < 20) continue;

        // Tiny natural organic grain jitter (±0.18 cell) keeps photo razor sharp
        const ox = portraitRect.x + (x + rowShift + (Math.random() - 0.5) * 0.34) * cellW;
        const oy = portraitRect.y + (y + 0.5 + (Math.random() - 0.5) * 0.34) * cellH;

        if (ox < -2 || ox > width + 2 || oy < -2 || oy > height + 2) continue;

        // Balanced normalized tone (0..1) keeping true midtones & highlights intact
        const norm = Math.min(1, Math.max(0, (lum - 20) / 212));

        // Ultra-fine sand-like dot radius strictly within 0.6px..1.18px
        const rad = settings.minRad + (settings.maxRad - settings.minRad) * Math.pow(norm, 0.85);

        // Map directly to the matching natural grayscale bucket rgb(v, v, v)
        const bIdx = Math.min(
          BUCKET_COUNT - 1,
          Math.max(0, Math.round(norm * (BUCKET_COUNT - 1)))
        );

        temp.push(ox, oy, rad, bIdx);
      }
    }

    const total = temp.length / 4;
    allocateArrays(total);

    const centerX = portraitRect.x + portraitRect.w * 0.5;
    const centerY = portraitRect.y + portraitRect.h * 0.42;

    for (let k = 0; k < total; k++) {
      const base = k * 4;
      const ox = temp[base];
      const oy = temp[base + 1];
      const rad = temp[base + 2];
      const bIdx = temp[base + 3];

      const angle = Math.atan2(oy - centerY, ox - centerX) + (Math.random() - 0.5) * 0.85;
      const dist = 110 + Math.random() * (isStackedMobile ? 250 : 380);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;

      oxArr[k] = ox;
      oyArr[k] = oy;
      dxArr[k] = dx;
      dyArr[k] = dy;
      radArr[k] = rad;
      phaseArr[k] = Math.random() * TWO_PI;
      bucketLists[bIdx].push(k);

      const spread = prefersReduced ? 0 : entryBurst * 0.65;
      pxArr[k] = ox + dx * spread;
      pyArr[k] = oy + dy * spread;
    }
  }

  function buildFallbackPortrait(settings) {
    const cx = isStackedMobile ? width * 0.5 : width * 0.68;
    const cy = isStackedMobile ? height * 0.48 : height * 0.48;
    const scale = Math.min(width, height) * (isStackedMobile ? 0.36 : 0.34);
    const total = isStackedMobile ? 2000 : 3400;

    allocateArrays(total);
    for (let k = 0; k < total; k++) {
      const a = Math.random() * TWO_PI;
      const r = Math.sqrt(Math.random());
      const ox = cx + Math.cos(a) * r * scale * 0.72;
      const oy = cy + Math.sin(a) * r * scale * 0.94;
      const norm = Math.max(0.08, 1 - r * 0.78);
      const bIdx = Math.min(BUCKET_COUNT - 1, Math.round(norm * (BUCKET_COUNT - 1)));

      oxArr[k] = ox;
      oyArr[k] = oy;
      pxArr[k] = ox;
      pyArr[k] = oy;
      dxArr[k] = Math.cos(a) * (130 + Math.random() * 240);
      dyArr[k] = Math.sin(a) * (130 + Math.random() * 240);
      radArr[k] = settings.minRad + (settings.maxRad - settings.minRad) * norm;
      phaseArr[k] = Math.random() * TWO_PI;
      bucketLists[bIdx].push(k);
    }
  }

  function emitTrail(x, y, vx, vy, isTouch) {
    const idx = trailCursor;
    trailCursor = (trailCursor + 1) % MAX_TRAIL;
    trailX[idx] = x + (Math.random() - 0.5) * 8;
    trailY[idx] = y + (Math.random() - 0.5) * 8;
    trailVX[idx] = vx * 0.1 + (Math.random() - 0.5) * 0.9;
    trailVY[idx] = vy * 0.1 + (Math.random() - 0.5) * 0.9;
    trailLife[idx] = 1;
    trailRad[idx] = isTouch ? 0.95 + Math.random() * 0.65 : 0.75 + Math.random() * 0.5;
    if (trailActiveCount < MAX_TRAIL) trailActiveCount++;
  }

  function spawnWave(x, y) {
    const idx = waveCursor;
    waveCursor = (waveCursor + 1) % MAX_WAVES;
    waveX[idx] = x;
    waveY[idx] = y;
    waveR[idx] = 4;
    waveLife[idx] = 1;
  }

  function updateScrollProgress() {
    const rect = hero.getBoundingClientRect();
    const raw = Math.max(0, -rect.top) / Math.max(1, rect.height * 0.88);
    scrollProgress = Math.max(0, Math.min(1, raw));
    applyUnderlayOpacity();
  }

  function renderFrame(now) {
    if (!isHeroVisible) {
      rafId = null;
      return;
    }

    if (lastTime === 0) lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsedTime += dt;

    // 60Hz-normalized step factor for identical physics at 60/90/120/144 Hz
    const f = dt * 60;

    // Smooth entry convergence into razor-sharp portrait
    const entryLerp = 1 - Math.exp(-5.0 * dt);
    entryBurst += (targetEntry - entryBurst) * entryLerp;
    if (entryBurst < 0.001 && targetEntry === 0) entryBurst = 0;

    applyUnderlayOpacity();

    ctx.clearRect(0, 0, width, height);

    const disperse = Math.max(scrollProgress * scrollProgress * 1.15, entryBurst);
    const fade = Math.max(0, 1 - scrollProgress * 0.85);

    const pr = pointer.radius;
    const prSq = pr * pr;
    const pX = pointer.x;
    const pY = pointer.y;
    const isPointerActive = pointer.active && !prefersReduced;
    // Gentle displacement so hover/drag feels liquid & refined, never messy
    const repelBoost = pointer.isTouch ? 7.2 : 5.4;

    const springFactor = 1 - Math.exp(-7.6 * dt);
    const damp = Math.pow(0.75, f);

    const waveSpeed = 240;
    let hasActiveWaves = false;
    for (let w = 0; w < MAX_WAVES; w++) {
      if (waveLife[w] > 0) {
        hasActiveWaves = true;
        waveR[w] += waveSpeed * dt;
        waveLife[w] = Math.max(0, waveLife[w] - 1.75 * dt);
      }
    }

    // 1. Update particles — zero idle distortion (only a whisper of 0.16px shimmer drift)
    for (let i = 0; i < count; i++) {
      const ox = oxArr[i];
      const oy = oyArr[i];
      const ph = phaseArr[i];

      let tx = ox + dxArr[i] * disperse;
      let ty = oy + dyArr[i] * disperse;

      if (!prefersReduced) {
        tx += Math.sin(elapsedTime * 1.05 + ph) * 0.16;
        ty += Math.cos(elapsedTime * 0.88 + ph * 1.15) * 0.16;
      }

      let x = pxArr[i];
      let y = pyArr[i];
      let vx = vxArr[i];
      let vy = vyArr[i];

      // Gentle cursor / finger-drag displacement
      if (isPointerActive) {
        const ddx = x - pX;
        const ddy = y - pY;
        const distSq = ddx * ddx + ddy * ddy;
        if (distSq < prSq && distSq > 0.08) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / pr;
          const impulse = falloff * falloff * repelBoost * f;
          vx += (ddx / dist) * impulse;
          vy += (ddy / dist) * impulse;
        }
      }

      // Subtle traveling tap/click ripple
      if (hasActiveWaves) {
        for (let w = 0; w < MAX_WAVES; w++) {
          const wl = waveLife[w];
          if (wl <= 0) continue;
          const ddx = x - waveX[w];
          const ddy = y - waveY[w];
          const dist = Math.sqrt(ddx * ddx + ddy * ddy);
          const band = Math.abs(dist - waveR[w]);
          if (band < 20 && dist > 0.1) {
            const push = (1 - band / 20) * wl * 2.8 * f;
            vx += (ddx / dist) * push;
            vy += (ddy / dist) * push;
          }
        }
      }

      // Crisp dt-normalized spring return
      vx = (vx + (tx - x) * springFactor * 1.55) * damp;
      vy = (vy + (ty - y) * springFactor * 1.55) * damp;
      x += vx * f * 0.56;
      y += vy * f * 0.56;

      pxArr[i] = x;
      pyArr[i] = y;
      vxArr[i] = vx;
      vyArr[i] = vy;
    }

    // 2. Batched ultra-fine circular rendering across natural grayscale buckets
    if (fade > 0.02) {
      for (let b = 0; b < BUCKET_COUNT; b++) {
        const list = bucketLists[b];
        const len = list.length;
        if (len === 0) continue;

        const style = BUCKET_STYLES[b];
        // Whisper-subtle living shimmer (never washes out midtones)
        const shimmer = prefersReduced
          ? 1
          : 0.96 + 0.04 * Math.sin(elapsedTime * 1.85 + b * 0.5);
        const alpha = Math.min(0.95, style.alpha * fade * shimmer);
        if (alpha < 0.02) continue;

        ctx.fillStyle = `rgba(${style.v},${style.v},${style.v},${alpha.toFixed(3)})`;
        ctx.beginPath();

        for (let j = 0; j < len; j++) {
          const idx = list[j];
          const rx = pxArr[idx];
          const ry = pyArr[idx];
          const r = radArr[idx];
          ctx.moveTo(rx + r, ry);
          ctx.arc(rx, ry, r, 0, TWO_PI);
        }

        ctx.fill();
      }
    }

    // 3. Subtle ripple ring
    if (hasActiveWaves && fade > 0.05) {
      for (let w = 0; w < MAX_WAVES; w++) {
        const wl = waveLife[w];
        if (wl <= 0) continue;
        ctx.strokeStyle = `rgba(225,225,225,${(wl * 0.16 * fade).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(waveX[w], waveY[w], waveR[w], 0, TWO_PI);
        ctx.stroke();
      }
    }

    // 4. Delicate fine-grain touch/pointer trail
    if (trailActiveCount > 0) {
      let alive = 0;
      for (let i = 0; i < MAX_TRAIL; i++) {
        let life = trailLife[i];
        if (life <= 0) continue;
        life -= dt * 2.6;
        if (life <= 0) {
          trailLife[i] = 0;
          continue;
        }
        alive++;
        trailLife[i] = life;
        trailX[i] += trailVX[i] * f * 0.8;
        trailY[i] += trailVY[i] * f * 0.8;

        const r = trailRad[i] * (0.4 + life * 0.7);
        ctx.fillStyle = `rgba(235,235,235,${(life * 0.34).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(trailX[i], trailY[i], r, 0, TWO_PI);
        ctx.fill();
      }
      trailActiveCount = alive;
    }

    rafId = requestAnimationFrame(renderFrame);
  }

  function ensureRunning() {
    if (isHeroVisible && rafId === null) {
      lastTime = 0;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function updatePointer(clientX, clientY, isTouch) {
    const rect = canvas.getBoundingClientRect();
    const nx = clientX - rect.left;
    const ny = clientY - rect.top;

    if (pointer.active) {
      pointer.vx = nx - pointer.x;
      pointer.vy = ny - pointer.y;
    } else {
      pointer.vx = 0;
      pointer.vy = 0;
    }

    pointer.x = nx;
    pointer.y = ny;
    pointer.isTouch = isTouch;
    pointer.active = true;

    const speed = Math.hypot(pointer.vx, pointer.vy);
    if (!prefersReduced && speed > 2.2 && nx >= -12 && nx <= width + 12 && ny >= -12 && ny <= height + 12) {
      emitTrail(nx, ny, pointer.vx, pointer.vy, isTouch);
    }
  }

  window.addEventListener(
    'mousemove',
    (e) => {
      if (!isHeroVisible) return;
      updatePointer(e.clientX, e.clientY, false);
    },
    { passive: true }
  );

  window.addEventListener('mouseleave', () => {
    pointer.active = false;
  });

  stage.addEventListener(
    'click',
    (e) => {
      if (prefersReduced) return;
      const rect = canvas.getBoundingClientRect();
      spawnWave(e.clientX - rect.left, e.clientY - rect.top);
    },
    { passive: true }
  );

  stage.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 0) {
        const t = e.touches[0];
        updatePointer(t.clientX, t.clientY, true);
        if (!prefersReduced) {
          spawnWave(pointer.x, pointer.y);
          emitTrail(pointer.x, pointer.y, 0, -1, true);
        }
      }
    },
    { passive: true }
  );

  stage.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 0) {
        const t = e.touches[0];
        updatePointer(t.clientX, t.clientY, true);
      }
    },
    { passive: true }
  );

  stage.addEventListener(
    'touchend',
    () => {
      window.setTimeout(() => {
        pointer.active = false;
      }, 200);
    },
    { passive: true }
  );

  window.addEventListener('scroll', updateScrollProgress, { passive: true });

  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resizeCanvas, 150);
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        isHeroVisible = entries[0].isIntersecting;
        if (isHeroVisible) ensureRunning();
      },
      { threshold: 0.01 }
    );
    observer.observe(hero);
  }

  window.addEventListener('preloader:complete', () => {
    targetEntry = 0;
  });

  if (!document.body.classList.contains('is-loading')) {
    entryBurst = 0;
    targetEntry = 0;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    loadedImage = img;
    resizeCanvas();
    updateScrollProgress();
    ensureRunning();
  };
  img.onerror = () => {
    loadedImage = null;
    resizeCanvas();
    updateScrollProgress();
    ensureRunning();
  };
  img.src = PORTRAIT_SRC;
})();
