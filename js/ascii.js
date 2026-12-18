const PALETTE = ' .,:;irsXA253hMHGS#9B&@';
const CHAR_W = 0.6; // Monospace character width divided by its height.

export class AsciiRenderer {
  constructor(video, canvas, cols = 90) {
    this.video = video;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cols = cols;
    this.sample = document.createElement('canvas'); // Offscreen sampling canvas.
    this.sctx = this.sample.getContext('2d', { willReadFrequently: true });
    this.onRevealed = null;
    this.running = false;
    this.revealed = false;
    this.last = 0;
    this.raf = 0;
    this.tick = this.tick.bind(this);
    this.layout = this.layout.bind(this);
  }

  start() {
    this.running = true;
    this.t0 = performance.now();
    this.layout();
    window.addEventListener('resize', this.layout);
    this.raf = requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.layout);
  }

  layout() {
    const vw = this.video.videoWidth || 640;
    const vh = this.video.videoHeight || 480;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.min(innerWidth * 0.9, 860, innerHeight * 0.6 * (vw / vh));
    this.rows = Math.round(this.cols * CHAR_W * (vh / vw));
    this.fs = width / (this.cols * CHAR_W);
    this.width = width;
    const height = this.rows * this.fs;
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.sample.width = this.cols;
    this.sample.height = this.rows;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.font = `${this.fs}px "Courier New", monospace`;
    this.ctx.textBaseline = 'top';
    this.grad = this.ctx.createLinearGradient(0, 0, width, height);
    this.grad.addColorStop(0, '#ffc4e1');
    this.grad.addColorStop(0.5, '#ffffff');
    this.grad.addColorStop(1, '#8fe9ff');
  }

  tick(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    if (now - this.last < 42 || this.video.readyState < 2) return; // ~24 fps
    this.last = now;

    const { sctx, ctx, cols, rows, fs } = this;
    sctx.save();
    sctx.translate(cols, 0);
    sctx.scale(-1, 1); // rendu miroir
    sctx.drawImage(this.video, 0, 0, cols, rows);
    sctx.restore();
    const px = sctx.getImageData(0, 0, cols, rows).data;

    const elapsed = now - this.t0;
    const shown = Math.min(rows, Math.floor(elapsed / 45)); // apparition progressive
    const scan = Math.floor(elapsed / 28) % rows;
    const glitch = Math.random() < 0.05 ? Math.floor(Math.random() * rows) : -1;

    ctx.clearRect(0, 0, this.width, rows * fs);
    for (let y = 0; y < shown; y++) {
      let line = '';
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        let l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
        l = Math.min(1, Math.max(0, (l - 0.5) * 1.5 + 0.5));
        line += PALETTE[Math.round(l * (PALETTE.length - 1))];
      }
      ctx.fillStyle = y === scan ? '#ffffff' : this.grad;
      ctx.fillText(line, y === glitch ? (Math.random() - 0.5) * fs * 3 : 0, y * fs);
    }

    if (!this.revealed && shown >= rows) {
      this.revealed = true;
      this.onRevealed?.();
    }
  }
}
