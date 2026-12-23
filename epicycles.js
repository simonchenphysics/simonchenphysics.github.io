// About page background: the planets' paths as seen from Earth, sketched live in a <canvas> as if
// by pencils. Each planet circles the Sun while the Earth does too, so from the Earth its path is
// the sum of two circles: Ptolemy's deferent and epicycle, or the first two Fourier modes. The
// paths draw themselves over about half a minute (sixteen years of sky) around the Earth, inside a
// zodiac ring like the one on old diagrams of the sky seen from the Earth; towards the end the pencils
// slow down and press more and more lightly until they lift off, and then the drawing stays still.
// Visitors who turn off motion get the finished drawing at once.
// To remove it: delete the <canvas> line and the <script> line in about.html.
(() => {
  const canvas = document.getElementById('epicycles');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');

  // orbits around the Sun: radius (astronomical units) and period (years); the Earth's is 1 and 1.
  // press: how hard that pencil presses (the Sun goes round the same circle every year, so its
  // pencil presses lightly or the circle would come out much darker than the rest)
  const PLANETS = [
    { r: 0.387, T: 0.241, press: 1 },     // Mercury
    { r: 0.723, T: 0.615, press: 1 },     // Venus
    { r: 0, T: 1, press: 0.25 },          // the Sun itself (a planet at the centre)
    { r: 1.524, T: 1.881, press: 1 },     // Mars
  ];
  const YEARS = 16;           // how much of the sky to draw
  const STEPS = 14000;        // steps per pencil in total (about 35 s, with the slow-down at the end)
  const FADE = 8000;          // over the last this-many steps the pencils press more and more lightly
  const PER_FRAME = 8;        // steps per pencil per frame: how fast the pencils move
  const dt = YEARS / STEPS;   // years per step
  let done, W, H, scale, dpr, across, rings, width;

  // the zodiac around the edge, as on old diagrams of the planets seen from the Earth: two circles,
  // a tick every 2 degrees (longer every 10), a line between signs every 30, and each sign's symbol
  const RING_IN = 2.75, RING_OUT = 3.1;                     // in astronomical units, like the paths

  // the signs' symbols, drawn by a ring pencil line by line (Aries to Pisces), each as strokes in
  // a box about 1 unit high, centred on 0. They come from the Hershey fonts. The Hershey Fonts were originally created by Dr. A. V. Hershey while working at
  // the U. S. National Bureau of Standards. Libra, which those symbols lack, was drawn to match.
  const SIGNS = [[[-0.447,0.211,-0.5,0.263,-0.5,0.368,-0.447,0.474,-0.342,0.526,-0.237,0.526,-0.132,0.474,-0.079,0.421,-0.026,0.316,0.026,0.053],[-0.5,0.368,-0.395,0.474,-0.289,0.474,-0.184,0.421,-0.132,0.368,-0.079,0.263,-0.026,0.053,-0.026,-0.526],[0.447,0.211,0.5,0.263,0.5,0.368,0.447,0.474,0.342,0.526,0.237,0.526,0.132,0.474,0.079,0.421,0.026,0.316,-0.026,0.053],[0.5,0.368,0.395,0.474,0.289,0.474,0.184,0.421,0.132,0.368,0.079,0.263,0.026,0.053,0.026,-0.526]],[[-0.474,0.526,-0.421,0.316,-0.368,0.211,-0.263,0.105,-0.105,0.053,0.105,0.053,0.263,0.105,0.368,0.211,0.421,0.316,0.474,0.526],[-0.474,0.526,-0.421,0.368,-0.368,0.263,-0.263,0.158,-0.105,0.105,0.105,0.105,0.263,0.158,0.368,0.263,0.421,0.368,0.474,0.526],[-0.105,0.105,-0.211,0.053,-0.263,-0.0,-0.316,-0.105,-0.316,-0.263,-0.263,-0.368,-0.158,-0.474,-0.053,-0.526,0.053,-0.526,0.158,-0.474,0.263,-0.368,0.316,-0.263,0.316,-0.105,0.263,-0.0,0.211,0.053,0.105,0.105],[-0.105,0.053,-0.211,-0.0,-0.263,-0.105,-0.263,-0.263,-0.211,-0.421],[0.211,-0.421,0.263,-0.263,0.263,-0.105,0.211,-0.0,0.105,0.053]],[[-0.263,0.316,-0.263,-0.316],[-0.211,0.263,-0.211,-0.263],[0.211,0.263,0.211,-0.263],[0.263,0.316,0.263,-0.316],[-0.474,0.474,-0.368,0.368,-0.263,0.316,-0.105,0.263,0.105,0.263,0.263,0.316,0.368,0.368,0.474,0.474],[-0.474,-0.474,-0.368,-0.368,-0.263,-0.316,-0.105,-0.263,0.105,-0.263,0.263,-0.316,0.368,-0.368,0.474,-0.474]],[[0.474,0.395,-0.316,0.395,-0.421,0.342,-0.474,0.237,-0.474,0.132,-0.421,0.026,-0.316,-0.026,-0.211,-0.026,-0.105,0.026,-0.053,0.132,-0.053,0.237,-0.105,0.342,0.474,0.342],[-0.474,0.184,-0.421,0.079,-0.368,0.026,-0.263,-0.026],[-0.053,0.184,-0.105,0.289,-0.158,0.342,-0.263,0.395],[-0.474,-0.395,0.316,-0.395,0.421,-0.342,0.474,-0.237,0.474,-0.132,0.421,-0.026,0.316,0.026,0.211,0.026,0.105,-0.026,0.053,-0.132,0.053,-0.237,0.105,-0.342,-0.474,-0.342],[0.474,-0.184,0.421,-0.079,0.368,-0.026,0.263,0.026],[0.053,-0.184,0.105,-0.289,0.158,-0.342,0.263,-0.395]],[[-0.132,-0.211,-0.237,-0.158,-0.289,-0.158,-0.395,-0.211,-0.447,-0.316,-0.447,-0.368,-0.395,-0.474,-0.289,-0.526,-0.237,-0.526,-0.132,-0.474,-0.079,-0.368,-0.079,-0.316,-0.132,-0.211,-0.395,0.053,-0.447,0.158,-0.447,0.316,-0.395,0.421,-0.289,0.474,-0.132,0.526,0.079,0.526,0.289,0.474,0.395,0.368,0.447,0.263,0.447,0.105,0.395,-0.053,0.237,-0.211,0.184,-0.316,0.184,-0.421,0.237,-0.526,0.342,-0.526,0.395,-0.474,0.447,-0.368],[-0.237,-0.105,-0.342,0.053,-0.395,0.158,-0.395,0.316,-0.342,0.421,-0.289,0.474],[0.079,0.526,0.237,0.474,0.342,0.368,0.395,0.263,0.395,0.105,0.342,-0.053,0.237,-0.211]],[[-0.526,0.342,-0.368,0.5,-0.263,0.342,-0.263,-0.237],[-0.421,0.447,-0.316,0.289,-0.316,-0.237],[-0.263,0.342,-0.105,0.5,0.0,0.342,0.0,-0.184],[-0.158,0.447,-0.053,0.289,-0.053,-0.184],[0.0,0.342,0.158,0.5,0.263,0.342,0.263,-0.5],[0.105,0.447,0.211,0.289,0.211,-0.5],[0.263,0.342,0.421,0.5,0.474,0.395,0.526,0.237,0.526,0.079,0.474,-0.079,0.421,-0.184,0.316,-0.289,0.158,-0.395,-0.105,-0.5],[0.368,0.447,0.421,0.395,0.474,0.237,0.474,0.079,0.421,-0.079,0.368,-0.184,0.263,-0.289,0.105,-0.395,-0.105,-0.5]],[[-0.45,0.06,-0.18,0.06,-0.18,0.06,-0.174,0.132,-0.156,0.2,-0.127,0.258,-0.09,0.302,-0.047,0.33,0.0,0.34,0.047,0.33,0.09,0.302,0.127,0.258,0.156,0.2,0.174,0.132,0.18,0.06,0.18,0.06,0.45,0.06],[-0.45,-0.2,0.45,-0.2],[-0.45,0.085,-0.18,0.085,-0.18,0.085,-0.174,0.157,-0.156,0.225,-0.127,0.283,-0.09,0.327,-0.047,0.355,0.0,0.365,0.047,0.355,0.09,0.327,0.127,0.283,0.156,0.225,0.174,0.157,0.18,0.085,0.18,0.085,0.45,0.085],[-0.45,-0.17500000000000002,0.45,-0.17500000000000002]],[[-0.579,0.289,-0.421,0.447,-0.263,0.289,-0.263,-0.342],[-0.474,0.395,-0.316,0.237,-0.316,-0.342],[-0.263,0.289,-0.105,0.447,0.053,0.289,0.053,-0.342],[-0.158,0.395,0.0,0.237,0.0,-0.342],[0.053,0.289,0.211,0.447,0.368,0.289,0.368,-0.289,0.474,-0.395],[0.158,0.395,0.316,0.237,0.316,-0.342,0.421,-0.447,0.579,-0.289]],[[0.421,0.421,-0.421,-0.421],[0.421,0.421,0.263,0.368,-0.053,0.368],[0.316,0.316,0.158,0.316,-0.053,0.368],[0.421,0.421,0.368,0.263,0.368,-0.053],[0.316,0.316,0.316,0.158,0.368,-0.053],[-0.053,-0.053,-0.421,-0.053],[-0.105,-0.105,-0.263,-0.105,-0.421,-0.053],[-0.053,-0.053,-0.053,-0.421],[-0.105,-0.105,-0.105,-0.263,-0.053,-0.421]],[[-0.5,0.105,-0.395,0.316,-0.132,-0.211],[-0.395,0.211,-0.132,-0.316,0.026,0.053,0.289,0.053,0.447,0.105,0.5,0.211,0.5,0.316,0.447,0.421,0.342,0.474,0.289,0.474,0.184,0.421,0.132,0.316,0.132,0.211,0.184,0.053,0.237,-0.053,0.289,-0.211,0.289,-0.368,0.184,-0.474],[0.289,0.474,0.237,0.421,0.184,0.316,0.184,0.211,0.289,-0.0,0.342,-0.158,0.342,-0.316,0.289,-0.421,0.184,-0.474]],[[-0.474,0.079,-0.316,0.237,-0.105,0.132],[-0.368,0.184,-0.158,0.079,0.0,0.237,0.158,0.132],[-0.053,0.184,0.105,0.079,0.263,0.237,0.368,0.132],[0.211,0.184,0.316,0.079,0.474,0.237],[-0.474,-0.237,-0.316,-0.079,-0.105,-0.184],[-0.368,-0.132,-0.158,-0.237,0.0,-0.079,0.158,-0.184],[-0.053,-0.132,0.105,-0.237,0.263,-0.079,0.368,-0.184],[0.211,-0.132,0.316,-0.237,0.474,-0.079]],[[-0.421,0.447,-0.211,0.342,-0.105,0.237,-0.053,0.079,-0.053,-0.079,-0.105,-0.237,-0.211,-0.342,-0.421,-0.447],[-0.421,0.447,-0.263,0.395,-0.158,0.342,-0.053,0.237,0.0,0.079],[0.0,-0.079,-0.053,-0.237,-0.158,-0.342,-0.263,-0.395,-0.421,-0.447],[0.421,0.447,0.263,0.395,0.158,0.342,0.053,0.237,0.0,0.079],[0.0,-0.079,0.053,-0.237,0.158,-0.342,0.263,-0.395,0.421,-0.447],[0.421,0.447,0.211,0.342,0.105,0.237,0.053,0.079,0.053,-0.079,0.105,-0.237,0.211,-0.342,0.421,-0.447],[-0.474,0.026,0.474,0.026],[-0.474,-0.026,0.474,-0.026]]];
  // the ring is drawn by two pencils at once. One draws the inner circle, stopping every 2 degrees to
  // draw a tick outwards; the other draws the outer circle and then the twelve signs' symbols. Each
  // moves at the speed that makes them finish together, so the inner one, with the ticks to draw too,
  // goes faster.
  function ringPencils() {
    const P = (r, deg) => {   // the point at distance r and angle deg from the Earth, in pixels
      const q = [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
      return [X(q), Y(q)];
    };
    const inner = [], outer = [];
    for (let deg = 0; deg < 360; deg += 2) {
      const len = deg % 30 === 0 ? 1 : deg % 10 === 0 ? 0.45 : 0.22;
      inner.push({ pts: [P(RING_IN, deg), P(RING_IN + len * (RING_OUT - RING_IN), deg)] });   // the tick
      inner.push({ pts: [P(RING_IN, deg), P(RING_IN, deg + 1), P(RING_IN, deg + 2)] });      // on round
    }
    outer.push({ pts: Array.from({ length: 361 }, (_, i) => P(RING_OUT, i)) });
    for (let k = 0; k < 12; k++) {   // each sign's symbol, halfway along its sign, clear of the ticks
      const c = P(RING_IN + 0.62 * (RING_OUT - RING_IN), 30 * k + 15), g = 0.17 * scale;
      for (const line of SIGNS[k]) {
        const pts = [];
        for (let i = 0; i < line.length; i += 2) pts.push([c[0] + line[i] * g, c[1] - line[i + 1] * g]);
        outer.push({ pts });
      }
    }
    return [inner, outer].map((strokes) => {
      let length = 0;
      for (const st of strokes)
        for (let i = 1; i < st.pts.length; i++)
          length += Math.hypot(st.pts[i][0] - st.pts[i - 1][0], st.pts[i][1] - st.pts[i - 1][1]);
      return { strokes, length, stroke: 0, seg: 1, along: 0 };
    });
  }

  // a ring pencil moves a distance `go` along its lines
  function advanceRing(p, go) {
    const STEP = 2 * dpr;
    while (go > 0 && p.stroke < p.strokes.length) {
      const st = p.strokes[p.stroke];
      const a = st.pts[p.seg - 1], b = st.pts[p.seg];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
      const d = Math.min(STEP, len - p.along, go);
      const t0 = p.along / len, t1 = (p.along + d) / len;
      ctx.globalAlpha = (0.35 + 0.35 * Math.random()) * 0.8;
      ctx.lineWidth = dpr * (0.6 + 0.5 * Math.random());
      ctx.beginPath();
      ctx.moveTo(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0);
      ctx.lineTo(a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1);
      ctx.stroke();
      p.along += d; go -= d;
      if (p.along >= len - 1e-9) {
        p.along = 0; p.seg++;
        if (p.seg >= st.pts.length) {
          p.stroke++; p.seg = 1;
        }
      }
    }
  }

  // a planet's place as seen from the Earth at time t (years): its circle minus the Earth's
  function place(p, t) {
    const a = 2 * Math.PI * t / p.T, e = 2 * Math.PI * t;
    return [p.r * Math.cos(a) - Math.cos(e), p.r * Math.sin(a) - Math.sin(e)];
  }
  const X = (q) => W * across + q[0] * scale;
  const Y = (q) => H * 0.58 - q[1] * scale;   // a little below the middle of the window

  function start() {
    dpr = window.devicePixelRatio || 1;
    // the drawing covers the first screenful of the page and scrolls with it, like a drawing on
    // the paper (the width leaves out the scroll bar, so the page never scrolls sideways)
    width = document.documentElement.clientWidth;
    canvas.style.width = width + 'px';
    canvas.style.height = window.innerHeight + 'px';
    W = canvas.width = Math.round(width * dpr);
    H = canvas.height = Math.round(window.innerHeight * dpr);
    // Mars reaches 1 + 1.524 from the Earth; fit that in the window
    scale = 0.37 * Math.min(W, H) / RING_OUT;
    // on wide screens the drawing sits to the right of the text; on phones it stays centred
    across = window.innerWidth >= 1000 ? 0.76 : 0.5;
    ctx.strokeStyle = 'rgb(55, 50, 45)';   // graphite (lightened further in style.css)
    ctx.lineCap = 'round';
    done = 0;
    rings = ringPencils();
    // the Earth, a dot in the middle
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgb(55, 50, 45)';
    ctx.beginPath(); ctx.arc(X([0, 0]), Y([0, 0]), 0.066 * scale, 0, 2 * Math.PI); ctx.fill();
  }

  // each pencil moves a few steps; graphite is grainy, so every short stroke is a little
  // lighter or darker and a little thinner or thicker than the one before
  function draw(stepsNow) {
    for (const p of PLANETS) {
      for (let k = 0; k < stepsNow; k++) {
        const t = (done + k) * dt;
        const q0 = place(p, t), q1 = place(p, t + dt);
        const left = Math.min(1, (STEPS - done - k) / FADE);   // 1 until the fade starts, then down to 0
        ctx.globalAlpha = (0.1 + 0.3 * Math.random()) * left * left * p.press;
        ctx.lineWidth = dpr * (0.6 + 0.6 * Math.random());
        ctx.beginPath();
        ctx.moveTo(X(q0), Y(q0));
        ctx.lineTo(X(q1), Y(q1));
        ctx.stroke();
      }
    }
    // both ring pencils finish by the time the planets are a little over halfway
    for (const p of rings) advanceRing(p, stepsNow * p.length / (0.55 * STEPS));
    done += stepsNow;
  }

  function frame() {
    // full speed until the fade, then slowing to about a third of it as the pencils lift
    const left = Math.min(1, (STEPS - done) / FADE);
    draw(Math.min(STEPS - done, Math.max(2, Math.round(PER_FRAME * (0.35 + 0.65 * left)))));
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
