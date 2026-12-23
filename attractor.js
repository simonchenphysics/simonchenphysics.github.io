// Homepage background: the Dadras attractor, sketched live in a <canvas> as if by pencils.
// A dozen or so "pencils" follow the Dadras equations, each leaving a grainy graphite line, so
// the attractor draws itself over about half a minute. Towards the end the pencils press more and
// more lightly until they lift off, and then the drawing stays still (no further work).
// Visitors who turn off motion get the finished drawing at once.
// To remove it: delete the <canvas> line and the <script> line in index.html.
(() => {
  const canvas = document.getElementById('attractor');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');

  // the Dadras equations: x' = y - a x + b y z,  y' = c y - x z + z,  z' = d x y - e z
  const a = 3, b = 2.7, c = 1.7, d = 2, e = 9;
  const PENCILS = 16;     // number of pencils
  const dt = 0.004;       // time step
  const STEPS = 14000;    // steps per pencil in total (~30 s at 8 per frame)
  const FADE = 8000;      // over the last this-many steps the pencils press more and more lightly
  const PER_FRAME = 8;    // steps per pencil per frame: how fast the pencils move
  const YAW = -35 * Math.PI / 180, PITCH = 55 * Math.PI / 180;   // the viewing angle
  let pts, done, W, H, scale, cx, cy, dpr, across, width;

  // one step of the Dadras equations
  function move(p) {
    const [x, y, z] = p;
    p[0] = x + dt * (y - a * x + b * y * z);
    p[1] = y + dt * (c * y - x * z + z);
    p[2] = z + dt * (d * x * y - e * z);
  }

  // a point seen from the viewing angle, before scaling: [across, up]
  function view(p) {
    const u = p[0] * Math.cos(YAW) - p[1] * Math.sin(YAW);
    const w = p[0] * Math.sin(YAW) + p[1] * Math.cos(YAW);
    return [u, w * Math.sin(PITCH) + p[2] * Math.cos(PITCH)];
  }
  const X = (p) => W * across + (view(p)[0] - cx) * scale;
  const Y = (p) => H / 2 - (view(p)[1] - cy) * scale;

  // a point near the origin, run until it has settled onto the attractor
  // (it starts at a random spot unless a starting spot is given)
  function settledPoint(p = [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1]) {
    for (let k = 0; k < 1500; k++) move(p);
    return p;
  }

  function start() {
    dpr = window.devicePixelRatio || 1;
    // the drawing covers the first screenful of the page and scrolls with it, like a drawing on
    // the paper (the width leaves out the scroll bar, so the page never scrolls sideways)
    width = document.documentElement.clientWidth;
    canvas.style.width = width + 'px';
    canvas.style.height = window.innerHeight + 'px';
    W = canvas.width = Math.round(width * dpr);
    H = canvas.height = Math.round(window.innerHeight * dpr);
    // frame the attractor: follow a few points to find how far it reaches. They always start from
    // the same spots, so the drawing sits in the same place every time the page loads
    const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
    for (let i = 0; i < 20; i++) {
      const p = settledPoint([Math.sin(i + 1), Math.cos(i + 1), Math.sin(2 * i + 1)]);
      for (let k = 0; k < 3000; k++) {
        move(p);
        const q = view(p);
        for (let j = 0; j < 2; j++) { lo[j] = Math.min(lo[j], q[j]); hi[j] = Math.max(hi[j], q[j]); }
      }
    }
    // on wide screens the drawing sits to the right of the text, so its dense middle covers no
    // words; on narrow screens (phones) the text fills the width, so it stays centred
    across = window.innerWidth >= 1000 ? 0.8 : 0.5;
    cx = (lo[0] + hi[0]) / 2;
    cy = (lo[1] + hi[1]) / 2;
    scale = Math.min(0.9 * W / (hi[0] - lo[0]), 0.85 * H / (hi[1] - lo[1]));
    ctx.strokeStyle = 'rgb(55, 50, 45)';   // graphite (lightened further in style.css)
    ctx.lineCap = 'round';
    pts = [];
    for (let i = 0; i < PENCILS; i++) pts.push(settledPoint());
    done = 0;
  }

  // each pencil moves a few steps; graphite is grainy, so every short stroke is a little
  // lighter or darker and a little thinner or thicker than the one before
  function draw(stepsNow) {
    for (const p of pts) {
      for (let k = 0; k < stepsNow; k++) {
        const x0 = X(p), y0 = Y(p);
        move(p);
        const left = Math.min(1, (STEPS - done - k) / FADE);   // 1 until the fade starts, then down to 0
        ctx.globalAlpha = (0.1 + 0.3 * Math.random()) * left * left;
        ctx.lineWidth = dpr * (0.6 + 0.6 * Math.random());
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(X(p), Y(p));
        ctx.stroke();
      }
    }
    done += stepsNow;
  }

  function frame() {
    draw(PER_FRAME);
    if (done < STEPS) requestAnimationFrame(frame);
  }

  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  start();
  if (still()) draw(STEPS);
  else requestAnimationFrame(frame);

  // a new window width starts the drawing again at the right size
  let timer;
  // (only when the width changes: on phones the height changes whenever the address bar hides or
  // shows as you scroll, and that should not restart the drawing)
  window.addEventListener('resize', () => {
    if (document.documentElement.clientWidth === width) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const wasDone = done >= STEPS;
      start();
      if (wasDone || still()) draw(STEPS);
      else requestAnimationFrame(frame);
    }, 200);
  });
})();
