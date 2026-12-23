// "Page not found" background: a charged particle trapped in the Earth's magnetic field, as in the
// Van Allen radiation belts, sketched live in a <canvas> as if by pencils. A few pencils first draw
// the Earth and, lightly, its field lines; then one follows the particle as it spirals around a field
// line, bounces between north and south, and drifts slowly round the Earth, once. Towards the end the
// pencil slows down and presses more and more lightly until it lifts off. Visitors who turn off
// motion get the finished drawing at once.
// The particle is computed as it is drawn (the Boris method), in units where the Earth's radius is 1,
// the field at its equator is 1 and the particle's charge over mass is 1. Its speed is exaggerated so
// that its spiral is large enough to see.
// To remove it: delete the <canvas> line and the <script> line in 404.html.
(() => {
  const canvas = document.getElementById('vanallen');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');

  const ELEV = 22 * Math.PI / 180, AZIM = -60 * Math.PI / 180;   // the viewing angle
  const PENCILS = 4;        // pencils for the Earth and the field lines
  const SPEED = 6.5;        // how fast those pencils move, in Earth radii per second
  const STEPS = 11550;      // the particle's steps: once round the Earth
  const FADE = 4000;        // over the last this-many steps its pencil slows and presses more lightly
  const PER_FRAME = 6;      // the particle's steps per frame at full speed
  let W, H, dpr, width, scale, cx, cy, lines, pencils, p, v, dt, done, last;

  // the view: d points from the Earth to the eye, right and up span the screen
  const d = [Math.cos(ELEV) * Math.cos(AZIM), Math.cos(ELEV) * Math.sin(AZIM), Math.sin(ELEV)];
  const right = [-Math.sin(AZIM), Math.cos(AZIM), 0];
  const up = [d[1] * right[2] - d[2] * right[1], d[2] * right[0] - d[0] * right[2], d[0] * right[1] - d[1] * right[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const X = (P) => cx + dot(P, right) * scale, Y = (P) => cy - dot(P, up) * scale;
  // a point is hidden if it is behind the Earth, within the Earth's outline on the screen
  const hidden = (P) => dot(P, d) < 0 && dot(P, P) - dot(P, d) ** 2 < 1;

  // the Earth's magnetic field: a dipole pointing south, 1 at the equator on the surface
  function field(P) {
    const [x, y, z] = P, r2 = x * x + y * y + z * z, r5 = r2 * r2 * Math.sqrt(r2), m = -z;
    return [3 * m * x / r5, 3 * m * y / r5, (3 * m * z + r2) / r5];
  }

  // one step of the particle (the Boris method: half a turn of the velocity about the field, a move)
  function step() {
    const B = field(p), t = B.map((b) => b * dt / 2), tt = dot(t, t), s = t.map((c) => 2 * c / (1 + tt));
    const vp = [v[0] + v[1] * t[2] - v[2] * t[1], v[1] + v[2] * t[0] - v[0] * t[2], v[2] + v[0] * t[1] - v[1] * t[0]];
    v = [v[0] + vp[1] * s[2] - vp[2] * s[1], v[1] + vp[2] * s[0] - vp[0] * s[2], v[2] + vp[0] * s[1] - vp[1] * s[0]];
    p = [p[0] + v[0] * dt, p[1] + v[1] * dt, p[2] + v[2] * dt];
  }

  function start() {
    dpr = window.devicePixelRatio || 1;
    // the drawing scrolls with the page, like a drawing on the paper (the width leaves out the
    // scroll bar, so the page never scrolls sideways)
    width = document.documentElement.clientWidth;
    const view = window.innerHeight;
    W = Math.round(width * dpr);
    // the drawing sits on the empty paper below the footer, centred, so it crosses no words; where
    // that space is too short (on phones) the drawing runs past the bottom of the window, and the
    // page grows so you can scroll down to it
    const top = (document.querySelector('footer').getBoundingClientRect().bottom + window.scrollY + 24) * dpr;
    const gap = 16 * dpr;
    // how far the drawing reaches on the screen, in Earth radii: the outermost field lines (4 Earth
    // radii out, all the way round) enclose the rest
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < 36; k++) {
      for (let i = 0; i <= 60; i++) {
        const lon = k * Math.PI / 18, lat = -Math.PI / 3 + (2 * Math.PI / 3) * i / 60, r = 4 * Math.cos(lat) ** 2;
        const P = [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
        x0 = Math.min(x0, dot(P, right)); x1 = Math.max(x1, dot(P, right));
        y0 = Math.min(y0, dot(P, up)); y1 = Math.max(y1, dot(P, up));
      }
    }
    // its size: as on the other pages, smaller if needed to fit below the footer, but not much smaller
    const full = Math.min(0.44 * Math.min(W, view * dpr) / 4.2, 0.9 * W / (x1 - x0));
    scale = Math.max(0.6 * full, Math.min(full, (view * dpr - top - gap) / (y1 - y0)));
    H = Math.max(Math.round(view * dpr), Math.ceil(top + (y1 - y0) * scale + gap));
    canvas.style.width = width + 'px';
    canvas.style.height = H / dpr + 'px';
    canvas.width = W; canvas.height = H;
    cx = W / 2 - (x0 + x1) / 2 * scale;
    cy = (top + H - gap) / 2 + (y0 + y1) / 2 * scale;
    ctx.strokeStyle = 'rgb(55, 50, 45)';      // graphite (lightened further in style.css)
    ctx.lineCap = 'round';
    // what the first pencils draw: the Earth's outline and equator, then the field lines
    const circle = (f) => Array.from({ length: 121 }, (_, i) => f(2 * Math.PI * i / 120));
    lines = [{ press: 0.9, pts: circle((a) => [Math.cos(a) * right[0] + Math.sin(a) * up[0],
                                               Math.cos(a) * right[1] + Math.sin(a) * up[1],
                                               Math.cos(a) * right[2] + Math.sin(a) * up[2]]) },
             { press: 0.5, pts: circle((a) => [Math.cos(a), Math.sin(a), 0]) }];
    for (const L of [2, 3, 4]) {
      const top = Math.acos(Math.sqrt(1 / L));   // where the line meets the Earth
      for (let k = 0; k < 8; k++) {
        const lon = k * Math.PI / 4, pts = [];
        for (let i = 0; i <= 120; i++) {
          const lat = -top + 2 * top * i / 120, r = L * Math.cos(lat) ** 2;
          pts.push([r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)]);
        }
        lines.push({ press: 0.3, pts });
      }
    }
    pencils = Array.from({ length: PENCILS }, () => ({ line: null, i: 1, along: 0 }));
    // the particle: on the equator 3 Earth radii out, moving at 50 degrees to the field
    p = [3, 0, 0];
    const a = 50 * Math.PI / 180, speed = 0.006;
    v = [0, speed * Math.sin(a), speed * Math.cos(a)];
    dt = 2 * Math.PI * 27 / 48;   // a 48th of its turn around the field line there
    done = 0; last = undefined;
  }

  // a short stroke between two points in space, unless it is behind the Earth; graphite is grainy,
  // so every stroke is a little lighter or darker and a little thinner or thicker than the last
  function stroke(P, Q, press) {
    if (hidden(P) || hidden(Q)) return;
    ctx.globalAlpha = (0.45 + 0.4 * Math.random()) * press;
    ctx.lineWidth = dpr * (0.6 + 0.5 * Math.random());
    ctx.beginPath(); ctx.moveTo(X(P), Y(P)); ctx.lineTo(X(Q), Y(Q)); ctx.stroke();
  }

  // move one of the first pencils a distance `go` (Earth radii) along its lines; false when done
  function advance(pen, go) {
    while (go > 0) {
      if (!pen.line) {
        if (!lines.length) return false;
        pen.line = lines.shift(); pen.i = 1; pen.along = 0;
      }
      const P = pen.line.pts[pen.i - 1], Q = pen.line.pts[pen.i];
      const len = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) || 1e-9;
      const dd = Math.min(len - pen.along, go), t0 = pen.along / len, t1 = (pen.along + dd) / len;
      const at = (t) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, P[2] + (Q[2] - P[2]) * t];
      stroke(at(t0), at(t1), pen.line.press);
      pen.along += dd; go -= dd;
      if (pen.along >= len - 1e-9) { pen.along = 0; pen.i++; if (pen.i >= pen.line.pts.length) pen.line = null; }
    }
    return true;
  }

  // the particle's pencil: `n` steps, pressing more lightly over the last FADE steps
  function trace(n) {
    for (let k = 0; k < n && done < STEPS; k++, done++) {
      const P = p; step();
      const left = Math.min(1, (STEPS - done) / FADE);
      stroke(P, p, left * left);
    }
  }

  function frame(now) {
    const sec = last === undefined ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    let busy = false;
    for (const pen of pencils) busy = advance(pen, SPEED * sec) || busy;
    if (!busy) {   // the Earth and its field are drawn: the particle, slowing as its pencil lifts
      const left = Math.min(1, (STEPS - done) / FADE);
      trace(Math.max(1, Math.round(PER_FRAME * (0.35 + 0.65 * left))));
    }
    if (done < STEPS) requestAnimationFrame(frame);
  }

  function drawAll() {
    for (const pen of pencils) advance(pen, Infinity);
    trace(STEPS);
  }

  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // wait for the web font, so the footer is where it will stay before the drawing is placed below it
  document.fonts.ready.then(() => {
    start();
    if (still()) drawAll();
    else requestAnimationFrame(frame);
  });

  // a new window width starts the drawing again at the right size
  // (only when the width changes: on phones the height changes whenever the address bar hides or
  // shows as you scroll, and that should not restart the drawing)
  let timer;
  window.addEventListener('resize', () => {
    if (document.documentElement.clientWidth === width) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const wasDone = done >= STEPS;
      start();
      if (wasDone || still()) drawAll();
      else requestAnimationFrame(frame);
    }, 200);
  });
})();
