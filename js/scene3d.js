// Background slideshow with bubbles and a light that follows the pointer.
// Keeps the same createScene API, so main.js does not need changes.
const SOURCES = ['assets/images/bg1.jpg', 'assets/images/bg2.jpg', 'assets/images/bg3.jpg'];
const HOLD = 9000; // Image display duration in milliseconds.
const FADE = 2200; // Crossfade duration in milliseconds.

export function createScene(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  let W = 0;
  let H = 0;

  const images = SOURCES.map((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    return img;
  });
  const ready = (img) => img.complete && img.naturalWidth > 0;

  const bubbles = Array.from({ length: coarse || innerWidth < 760 ? 12 : 24 }, () => ({
    x: Math.random(), y: Math.random(), r: 8 + Math.random() * 38,
    vy: 0.015 + Math.random() * 0.04, ph: Math.random() * 6.28, z: 0.3 + Math.random(),
  }));

  const mouse = { x: 0, y: 0 }; // -1..1, y increases downward.
  const target = { x: 0, y: 0 };
  let lastMove = -1;
  let veil = 0.06;

  const onMove = (e) => {
    target.x = (e.clientX / innerWidth) * 2 - 1;
    target.y = (e.clientY / innerHeight) * 2 - 1;
    lastMove = performance.now();
  };
  const resize = () => {
    W = canvas.width = Math.round(innerWidth * dpr);
    H = canvas.height = Math.round(innerHeight * dpr);
  };

  function drawCover(img, alpha, zoom, ox, oy) {
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (W - w) / 2 + ox, (H - h) / 2 + oy, w, h);
  }

  function drawBubble(x, y, r, near, hue) {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.75, 'rgba(190,235,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0.55)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.strokeStyle = `hsla(${hue},90%,85%,${0.3 + 0.4 * near})`; // Iridescent reflection reacts to the light.
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * near})`;
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const t0 = performance.now();
  let prev = t0;
  let raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(now - prev, 50);
    prev = now;
    const t = (now - t0) * (reducedMotion ? 0.2 : 1);

    // Animate automatically until pointer movement, or after 4 seconds idle on mobile.
    const idle = lastMove < 0 || (coarse && now - lastMove > 4000);
    if (idle && !reducedMotion) {
      target.x = Math.sin(t * 0.0005) * 0.6;
      target.y = Math.cos(t * 0.00037) * 0.4;
    }
    mouse.x += (target.x - mouse.x) * 0.06;
    mouse.y += (target.y - mouse.y) * 0.06;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    const loaded = images.filter(ready);
    if (loaded.length) {
      const n = reducedMotion ? 1 : loaded.length;
      const cycle = HOLD + FADE;
      const frameIndex = Number.isFinite(t) ? Math.floor(t / cycle) : 0;
      const k = ((frameIndex % n) + n) % n;
      const local = Number.isFinite(t) ? t % cycle : 0;
      const ox = -mouse.x * 0.015 * W; // Parallax from pointer movement.
      const oy = -mouse.y * 0.015 * H;
      drawCover(loaded[k] || loaded[0], 1, 1.1 + (reducedMotion ? 0 : 0.08 * (local / cycle)), ox, oy);
      const next = loaded[(k + 1) % n];
      if (n > 1 && local > HOLD && next) drawCover(next, (local - HOLD) / FADE, 1.1, ox, oy);
    }

    // A light overlay keeps text readable over the background.
    veil += ((document.body.classList.contains('in-site') ? 0.28 : 0.06) - veil) * 0.03;
    ctx.globalAlpha = veil;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Light follows the pointer.
    const lx = (mouse.x * 0.5 + 0.5) * W;
    const ly = (mouse.y * 0.5 + 0.5) * H;
    const R = Math.min(W, H) * 0.35;
    const light = ctx.createRadialGradient(lx, ly, 0, lx, ly, R);
    light.addColorStop(0, 'rgba(255,255,255,0.55)');
    light.addColorStop(0.4, 'rgba(255,240,250,0.18)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    ctx.fillStyle = light;
    ctx.fillRect(lx - R, ly - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';

    // Floating bubbles.
    for (const b of bubbles) {
      if (!reducedMotion) b.y -= (b.vy * dt) / 1000;
      if (b.y < -0.1) {
        b.y = 1.1;
        b.x = Math.random();
      }
      const x = b.x * W + Math.sin(t * 0.0004 + b.ph) * 20 * dpr - mouse.x * 30 * b.z * dpr;
      const y = b.y * H - mouse.y * 20 * b.z * dpr;
      const r = b.r * b.z * dpr;
      const near = Math.max(0, 1 - Math.hypot(x - lx, y - ly) / R);
      drawBubble(x, y, r, near, (b.ph * 57 + t * 0.02) % 360);
    }
    ctx.globalAlpha = 1;
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('resize', resize);
  resize();
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
    },
  };
}
