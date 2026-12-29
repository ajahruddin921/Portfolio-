/* ==========================================================================
   BREAK IT IF YOU CAN — RETRO HTML5 CANVAS BRICK BREAKER
   Destructible pixel-grid bricks spelling "CODE THAT SHIPS"
   Controls: Mouse, Arrow Keys / A & D, Touch Drag
   ========================================================================== */

(function () {
  'use strict';

  const canvas = document.getElementById('brickCanvas');
  const frame = document.getElementById('gameCanvasFrame');
  if (!canvas || !frame) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scoreEl = document.getElementById('gameScore');
  const bestEl = document.getElementById('gameBest');
  const bricksEl = document.getElementById('gameBricks');
  const livesEl = document.getElementById('gameLives');
  const startBtn = document.getElementById('gameStartBtn');
  const restartBtn = document.getElementById('gameRestartBtn');
  const overlay = document.getElementById('gameOverlay');
  const overlayLabel = document.getElementById('gameOverlayLabel');
  const overlayTitle = document.getElementById('gameOverlayTitle');
  const overlaySub = document.getElementById('gameOverlaySub');
  const overlayBtn = document.getElementById('gameOverlayBtn');
  const statusText = document.getElementById('gameStatusText');

  const BEST_KEY = 'ajahruddin_brick_best_v1';

  // Crisp 3x5 bitmap glyphs for spelling "CODE THAT SHIPS"
  const FONT_3X5 = {
    C: ['111', '100', '100', '100', '111'],
    O: ['111', '101', '101', '101', '111'],
    D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '110', '100', '111'],
    T: ['111', '010', '010', '010', '010'],
    H: ['101', '101', '111', '101', '101'],
    A: ['010', '101', '111', '101', '101'],
    S: ['111', '100', '111', '001', '111'],
    I: ['111', '010', '010', '010', '111'],
    P: ['111', '101', '111', '100', '100'],
  };

  const WORD_LINES = ['CODE', 'THAT', 'SHIPS'];
  const LINE_SHADES = ['#f5f5f5', '#c8c8d0', '#f5f5f5'];

  let width = 800;
  let height = 420;
  let dpr = 1;

  let state = 'ready'; // 'ready' | 'playing' | 'paused' | 'won' | 'lost'
  let score = 0;
  let bestScore = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  let lives = 3;
  let rafId = null;

  let bricks = [];
  let sparks = [];
  let trail = [];

  const paddle = {
    w: 112,
    h: 11,
    x: 344,
    y: 386,
    speed: 9,
  };

  const ball = {
    r: 6.5,
    x: 400,
    y: 374,
    vx: 0,
    vy: 0,
    baseSpeed: 5.4,
    stuck: true,
  };

  const keys = { left: false, right: false };

  function buildWordGrid() {
    // Determine max character columns across lines
    const colsPerLine = WORD_LINES.map((word) => word.length * 4 - 1);
    const maxCols = Math.max(...colsPerLine); // SHIPS -> 19
    const totalRows = WORD_LINES.length * 5 + (WORD_LINES.length - 1) * 1; // 17 rows

    const paddingX = Math.max(24, width * 0.1);
    const paddingTop = Math.max(28, height * 0.09);
    const maxGridW = width - paddingX * 2;
    const maxGridH = height * 0.5;

    const gapX = Math.max(2.5, Math.min(5, width * 0.005));
    const gapY = Math.max(2.5, Math.min(4.5, height * 0.009));

    const brickW = Math.floor((maxGridW - gapX * (maxCols - 1)) / maxCols);
    const brickH = Math.max(
      7,
      Math.min(16, Math.floor((maxGridH - gapY * (totalRows - 1)) / totalRows))
    );

    const gridW = maxCols * brickW + (maxCols - 1) * gapX;
    const startX = (width - gridW) * 0.5;

    bricks = [];
    let rowCursor = 0;

    WORD_LINES.forEach((word, lineIdx) => {
      const lineCols = word.length * 4 - 1;
      const lineOffsetCols = (maxCols - lineCols) * 0.5;
      const shade = LINE_SHADES[lineIdx % LINE_SHADES.length];

      for (let cIdx = 0; cIdx < word.length; cIdx++) {
        const glyph = FONT_3X5[word[cIdx]];
        if (!glyph) continue;
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 3; c++) {
            if (glyph[r][c] === '1') {
              const col = lineOffsetCols + cIdx * 4 + c;
              const row = rowCursor + r;
              bricks.push({
                x: startX + col * (brickW + gapX),
                y: paddingTop + row * (brickH + gapY),
                w: brickW,
                h: brickH,
                alive: true,
                shade,
                lineIdx,
              });
            }
          }
        }
      }
      rowCursor += 6; // 5 pixel rows + 1 clean separator row
    });
  }

  function resizeGame(keepState) {
    const rect = frame.getBoundingClientRect();
    const newW = Math.max(300, Math.floor(rect.width));
    const newH = Math.max(280, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    const prevRatio = paddle.x / Math.max(1, width - paddle.w);
    width = newW;
    height = newH;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    paddle.w = Math.max(78, Math.min(132, Math.floor(width * 0.16)));
    paddle.h = 10;
    paddle.y = height - 28;
    paddle.x = Math.max(8, Math.min(width - paddle.w - 8, prevRatio * (width - paddle.w)));

    ball.r = Math.max(5.5, Math.min(7, width * 0.008));
    ball.baseSpeed = Math.max(4.6, Math.min(6.4, height * 0.0132));

    if (!keepState || bricks.length === 0) {
      buildWordGrid();
    } else {
      // Reflow surviving bricks cleanly on resize
      const aliveMap = bricks.map((b) => b.alive);
      buildWordGrid();
      bricks.forEach((b, i) => {
        if (i < aliveMap.length) b.alive = aliveMap[i];
      });
    }

    if (ball.stuck) {
      ball.x = paddle.x + paddle.w * 0.5;
      ball.y = paddle.y - ball.r - 2;
    }

    updateHud();
    render();
  }

  function resetBall() {
    ball.stuck = true;
    ball.x = paddle.x + paddle.w * 0.5;
    ball.y = paddle.y - ball.r - 2;
    ball.vx = 0;
    ball.vy = 0;
    trail = [];
  }

  function launchBall() {
    if (!ball.stuck) return;
    ball.stuck = false;
    const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.65;
    ball.vx = Math.cos(angle) * ball.baseSpeed;
    ball.vy = Math.sin(angle) * ball.baseSpeed;
  }

  function startNewGame(autoLaunch) {
    score = 0;
    lives = 3;
    sparks = [];
    buildWordGrid();
    paddle.x = (width - paddle.w) * 0.5;
    resetBall();
    state = 'playing';
    hideOverlay();
    if (autoLaunch) launchBall();
    updateHud();
    ensureLoop();
  }

  function showOverlay(label, title, sub, buttonText) {
    if (overlayLabel) overlayLabel.textContent = label;
    if (overlayTitle) overlayTitle.textContent = title;
    if (overlaySub) overlaySub.textContent = sub;
    if (overlayBtn) overlayBtn.textContent = buttonText;
    if (overlay) overlay.classList.remove('is-hidden');
  }

  function hideOverlay() {
    if (overlay) overlay.classList.add('is-hidden');
  }

  function updateHud() {
    const aliveCount = bricks.reduce((acc, b) => acc + (b.alive ? 1 : 0), 0);
    if (scoreEl) scoreEl.textContent = String(score).padStart(4, '0');
    if (bestEl) bestEl.textContent = String(bestScore).padStart(4, '0');
    if (bricksEl) bricksEl.textContent = String(aliveCount).padStart(2, '0');

    if (livesEl) {
      const dots = livesEl.querySelectorAll('span');
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-lost', i >= lives);
      });
    }

    if (startBtn) {
      if (state === 'playing') startBtn.textContent = 'Pause';
      else if (state === 'paused') startBtn.textContent = 'Resume';
      else startBtn.textContent = 'Start Game';
    }

    if (statusText) {
      if (state === 'playing') statusText.textContent = 'PLAYING • BREAK ALL BRICKS';
      else if (state === 'paused') statusText.textContent = 'PAUSED';
      else if (state === 'won') statusText.textContent = 'ALL BRICKS CLEARED — CODE SHIPPED!';
      else if (state === 'lost') statusText.textContent = 'GAME OVER — TRY AGAIN';
      else statusText.textContent = 'PRESS START TO PLAY';
    }
  }

  function spawnBurst(x, y, shade) {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.4;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.8 + Math.random() * 2.2,
        life: 1,
        shade,
      });
    }
  }

  function step() {
    if (state !== 'playing') return;

    // Keyboard paddle movement
    if (keys.left) paddle.x -= paddle.speed;
    if (keys.right) paddle.x += paddle.speed;
    paddle.x = Math.max(8, Math.min(width - paddle.w - 8, paddle.x));

    if (ball.stuck) {
      ball.x = paddle.x + paddle.w * 0.5;
      ball.y = paddle.y - ball.r - 2;
    } else {
      ball.x += ball.vx;
      ball.y += ball.vy;

      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 9) trail.shift();

      // Wall collisions
      if (ball.x - ball.r <= 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx);
      } else if (ball.x + ball.r >= width) {
        ball.x = width - ball.r;
        ball.vx = -Math.abs(ball.vx);
      }

      if (ball.y - ball.r <= 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy);
      }

      // Paddle collision with smooth angle control
      if (
        ball.vy > 0 &&
        ball.y + ball.r >= paddle.y &&
        ball.y - ball.r <= paddle.y + paddle.h + 4 &&
        ball.x >= paddle.x - ball.r &&
        ball.x <= paddle.x + paddle.w + ball.r
      ) {
        const hitPos = (ball.x - (paddle.x + paddle.w * 0.5)) / (paddle.w * 0.5);
        const clamped = Math.max(-0.92, Math.min(0.92, hitPos));
        const speed = Math.min(8.2, Math.hypot(ball.vx, ball.vy) * 1.015);
        const bounceAngle = clamped * (Math.PI * 0.36);

        ball.vx = Math.sin(bounceAngle) * speed;
        ball.vy = -Math.cos(bounceAngle) * speed;
        ball.y = paddle.y - ball.r - 1;
      }

      // Brick collisions
      for (let i = 0; i < bricks.length; i++) {
        const b = bricks[i];
        if (!b.alive) continue;

        if (
          ball.x + ball.r > b.x &&
          ball.x - ball.r < b.x + b.w &&
          ball.y + ball.r > b.y &&
          ball.y - ball.r < b.y + b.h
        ) {
          b.alive = false;
          score += b.lineIdx === 1 ? 20 : 15;
          if (score > bestScore) {
            bestScore = score;
            try {
              window.localStorage.setItem(BEST_KEY, String(bestScore));
            } catch (e) {
              // ignore storage errors
            }
          }

          spawnBurst(b.x + b.w * 0.5, b.y + b.h * 0.5, b.shade);

          // Determine side of impact cleanly
          const overlapL = ball.x + ball.r - b.x;
          const overlapR = b.x + b.w - (ball.x - ball.r);
          const overlapT = ball.y + ball.r - b.y;
          const overlapB = b.y + b.h - (ball.y - ball.r);
          const minX = Math.min(overlapL, overlapR);
          const minY = Math.min(overlapT, overlapB);

          if (minX < minY) ball.vx = -ball.vx;
          else ball.vy = -ball.vy;

          updateHud();
          break;
        }
      }

      // Check win
      if (bricks.every((b) => !b.alive)) {
        state = 'won';
        updateHud();
        showOverlay('VICTORY', 'CODE SHIPPED.', `Final Score: ${score}`, 'Play Again');
      }

      // Bottom out
      if (ball.y - ball.r > height + 10) {
        lives--;
        if (lives <= 0) {
          state = 'lost';
          updateHud();
          showOverlay('GAME OVER', 'TRY AGAIN', `Score: ${score} • Best: ${bestScore}`, 'Restart Game');
        } else {
          resetBall();
          updateHud();
          // Brief pause then re-launch on tap/click or automatic small nudge
          window.setTimeout(() => {
            if (state === 'playing' && ball.stuck) launchBall();
          }, 550);
        }
      }
    }

    // Update sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.08;
      s.life -= 0.032;
      if (s.life <= 0) sparks.splice(i, 1);
    }
  }

  function render() {
    ctx.clearRect(0, 0, width, height);

    // Subtle dark inner grid for retro precision feel
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.lineWidth = 1;
    const gridStep = 40;
    for (let x = gridStep; x < width; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = gridStep; y < height; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Bricks
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i];
      if (!b.alive) continue;
      ctx.fillStyle = b.shade;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(b.x, b.y, b.w, Math.max(1.5, b.h * 0.24));
    }

    // Ball motion trail
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i];
      const ratio = (i + 1) / (trail.length + 1);
      ctx.beginPath();
      ctx.arc(t.x, t.y, ball.r * ratio * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${(ratio * 0.24).toFixed(3)})`;
      ctx.fill();
    }

    // Paddle
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,0.35)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    const r = paddle.h * 0.5;
    ctx.beginPath();
    ctx.roundRect
      ? ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, r)
      : ctx.rect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx.fill();
    ctx.restore();

    // Ball
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,0.85)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Shatter particles
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.shade;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    step();
    render();
    if (state === 'playing' || sparks.length > 0) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function ensureLoop() {
    if (rafId === null) {
      rafId = requestAnimationFrame(loop);
    }
  }

  // Controls
  function movePaddleToClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    paddle.x = Math.max(8, Math.min(width - paddle.w - 8, x - paddle.w * 0.5));
    if (ball.stuck) {
      ball.x = paddle.x + paddle.w * 0.5;
    }
    if (state !== 'playing') render();
  }

  frame.addEventListener(
    'mousemove',
    (e) => {
      if (state === 'playing') movePaddleToClientX(e.clientX);
    },
    { passive: true }
  );

  frame.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 0) {
        movePaddleToClientX(e.touches[0].clientX);
        if (state === 'playing' && ball.stuck) launchBall();
      }
    },
    { passive: true }
  );

  frame.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 0) {
        e.preventDefault();
        movePaddleToClientX(e.touches[0].clientX);
      }
    },
    { passive: false }
  );

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = true;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = true;
    if (e.code === 'Space' && state === 'playing' && ball.stuck) {
      e.preventDefault();
      launchBall();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = false;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = false;
  });

  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (state === 'playing') {
        state = 'paused';
        showOverlay('PAUSED', 'GAME PAUSED', 'Take a breather and jump back in.', 'Resume');
        updateHud();
      } else if (state === 'paused') {
        state = 'playing';
        hideOverlay();
        updateHud();
        ensureLoop();
      } else {
        startNewGame(true);
      }
    });
  }

  if (restartBtn) {
    restartBtn.addEventListener('click', () => startNewGame(true));
  }

  if (overlayBtn) {
    overlayBtn.addEventListener('click', () => {
      if (state === 'paused') {
        state = 'playing';
        hideOverlay();
        updateHud();
        ensureLoop();
      } else {
        startNewGame(true);
      }
    });
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => resizeGame(true), 160);
  });

  resizeGame(false);
})();
