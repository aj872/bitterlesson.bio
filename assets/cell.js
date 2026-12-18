(() => {
  const INK = '#2B2118';
  const cv = document.getElementById('cell');
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const H = 460, MEM = 230;
  let W = 1200, S = 1, dpr = 1, T = 0;

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- colour helpers: 9 depth shades per pastel, cached ---------- */
  const shadeCache = new Map();
  function shade(hex, level) { // level -4..4
    const k = hex + level;
    let s = shadeCache.get(k);
    if (!s) {
      const f = 1 + level * 0.028;
      const c = [1, 3, 5].map((i) => clamp(Math.round(parseInt(hex.slice(i, i + 2), 16) * f), 0, 255));
      s = `rgb(${c[0]},${c[1]},${c[2]})`;
      shadeCache.set(k, s);
    }
    return s;
  }
  const darken = (hex, f) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');

  /* ---------- genes: four programmes the perturbation can switch on ---------- */
  const GENES = ['#E98A73', '#7FB7D8', '#8CCBA6', '#A79BD8', '#F2C14E'];
  const GHOST = GENES.map((c) => darken(c, 0.62));
  const CENTRES = [0.04, 0.27, 0.5, 0.73, 0.96];
  function weights(u, sigma, shift) {
    return CENTRES.map((c) => Math.exp(-((((u + shift) - c) / sigma) ** 2)) + 0.06);
  }
  function pick(w, r) {
    const tot = w.reduce((a, b) => a + b, 0);
    let x = r * tot;
    for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; }
    return w.length - 1;
  }

  /* ---------- 3D sphere bodies (proteins and channels) ---------- */
  function blob(R, n, fills, rmin, rmax, sy = 0.85, sz = 0.9) {
    const out = [];
    for (let i = 0; i < n; i++) {
      let x, y, z;
      do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
      out.push({ x: x * R, y: y * R * sy, z: z * R * sz, r: rmin + rnd() * (rmax - rmin), f: fills[i % fills.length], side: 0 });
    }
    return out;
  }
  function column(fills) { // two halves of a transmembrane protein with a pore between them
    const out = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 15; i++) {
        let x, y, z;
        do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
        out.push({ x: side * 29 + x * 14, y: y * 62, z: z * 22, r: 10 + rnd() * 6, f: fills[i % fills.length], side });
      }
    }
    return out;
  }
  const body = (o) => Object.assign({ px: 0, py: 0, vx: 0, vy: 0, a: rnd() * 6.28, w: (rnd() < 0.5 ? -1 : 1) * (0.12 + rnd() * 0.18), e: 0, ph: rnd() * 6.28, hov: 0, proj: [] }, o);

  const proteins = [
    // extracellular
    body({ fx: 0.08, hy: 92, R: 50, s: blob(50, 30, ['#7FB7D8', '#9CCBE4'], 9, 15), depth: 0.6 }),
    body({ fx: 0.44, hy: 84, R: 38, s: blob(38, 20, ['#8CCBA6', '#A8D9BC'], 9, 14), depth: 0.9 }),
    body({ fx: 0.585, hy: 120, R: 32, s: blob(32, 14, ['#F2D06B', '#F6DE92'], 8, 13), depth: 0.4 }),
    body({ fx: 0.9, hy: 86, R: 56, s: blob(56, 34, ['#7FB7D8', '#6AA5C9'], 9, 15), depth: 1 }),
    // cytoplasm
    body({ fx: 0.07, hy: 372, R: 44, s: blob(44, 24, ['#E9A3B8', '#F1BDCD'], 9, 15), depth: 0.8 }),
    body({ fx: 0.3, hy: 330, R: 30, s: blob(30, 14, ['#6FB3AE', '#8CC6C2'], 8, 13), depth: 0.5 }),
    body({ fx: 0.63, hy: 305, R: 36, s: blob(40, 22, ['#F4B183', '#F7C6A2'], 9, 14), depth: 0.9 }),
    body({ fx: 0.93, hy: 380, R: 40, s: blob(40, 20, ['#C7A6D9', '#D8BFE6'], 9, 14), depth: 0.6 })
  ];
  const pump = body({ kind: 'pump', col: true, fx: 0.22, hy: MEM, R: 62, s: column(['#E98A73', '#F0A58F', '#D9735E']), depth: 0.7, rate: 1.4, boost: 0, squeeze: 0, acc: 0, label: 0 });
  const gate = body({ kind: 'gate', col: true, fx: 0.79, hy: MEM, R: 62, s: column(['#A79BD8', '#BDB3E6', '#9184C9']), depth: 0.7, open: 0, openT: 0, acc: 0, label: 0 });
  const channels = [pump, gate];
  // signalling relay from the channel to the nucleus
  const kinases = [0, 1, 2].map(() => body({ kind: 'kin', fx: 0.5, hy: 330, R: 17, s: blob(17, 9, ['#A79BD8', '#BDB3E6'], 7, 10), depth: 0.6, P: 0 }));
  let sigs = [], sigAcc = 0;

  /* ---------- nucleus ---------- */
  const N = { x: 600, y: 520, tx: 600, ty: 520, r: 165, pores: [], kick: 0, signal: 0 };
  const PORE_ANGLES = [-160, -140, -120, -100, -80, -60, -40, -20].map((d) => d * Math.PI / 180);
  const chromatin = [];
  for (let k = 0; k < 7; k++) {
    let x = (rnd() - 0.5) * 1.1, y = (rnd() - 0.5) * 1.1, a = rnd() * 6.28;
    const pts = [];
    for (let i = 0; i < 26; i++) {
      a += (rnd() - 0.5) * 1.6; x += Math.cos(a) * 0.05; y += Math.sin(a) * 0.05;
      const d = Math.hypot(x, y); if (d > 0.8) { x *= 0.8 / d; y *= 0.8 / d; a += Math.PI; }
      pts.push([x, y]);
    }
    chromatin.push(pts);
  }
  const LOCI = [[-0.5, -0.3], [-0.26, -0.58], [0.04, -0.68], [0.32, -0.56], [0.52, -0.28]];
  let locusGlow = [0, 0, 0, 0, 0];

  function perturbation() {
    const u = clamp((N.x - W * 0.14) / (W * 0.72), 0, 1);
    const top = N.y - N.r; // higher nucleus, stronger dose
    const v = clamp((400 - top) / 115, 0, 1);
    // the pathway pushes expression toward a different programme; the model only half anticipates it
    return { u: clamp(u + N.signal * 0.3, 0, 1), uPred: clamp(u + N.signal * 0.12, 0, 1), v: clamp(v + N.signal * 0.35, 0, 1), vPred: clamp(v + N.signal * 0.12, 0, 1) };
  }

  // expression level of each of the five genes, observed and as the model predicts it
  function levels(uu, sigma, shift, v) {
    const w = weights(uu, sigma, shift), m = Math.max(...w);
    return w.map((x) => clamp(0.08 + (x / m) * (0.3 + 0.75 * v), 0, 1));
  }
  const MAXB = 15, minBeads = (l) => 4 + Math.round(l * (MAXB - 4));
  const cooldown = [0, 0.8, 1.6, 2.4, 3.2];

  /* ---------- particles ---------- */
  let dots = [], lipids = [], transcripts = [], ions = [], ripples = [];
  const history = [];

  function buildLipids() {
    lipids = [];
    for (let x = 8; x < W; x += 16) {
      if (channels.some((c) => Math.abs(x - c.fx * W) < 58)) continue;
      lipids.push(x);
    }
  }

  function layout() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    S = r.height / H; W = r.width / S;
    N.r = clamp(W * 0.15, 120, 170);
    const oldTop = layout.done ? N.ty - N.r : 330;
    if (!layout.done) { N.tx = N.x = W * 0.5; layout.done = true; }
    N.tx = clamp(N.tx, W * 0.14, W * 0.86); N.ty = clamp(oldTop, 285, 400) + N.r; N.y = N.ty;
    buildLipids();
    if (!dots.length) for (let i = 0; i < 90; i++) dots.push({ x: rnd() * 1600, y: rnd() * H, r: 1.5 + rnd() * 2.5 });
  }

  // one strand per gene at most: its length is how much of that RNA the cell makes
  function spawnTranscript(g, lo, lp) {
    const vis = N.pores.filter((p) => p.y < H - 6 && p.y > MEM + 40);
    if (!vis.length) return;
    const used = transcripts.map((t) => t.pore);
    const free = vis.filter((p) => !used.includes(p.a));
    const p = (free.length ? free : vis)[Math.floor(Math.random() * (free.length || vis.length))];
    const n = minBeads(lo), np = minBeads(lp);
    history.push(Math.abs(n - np) <= 1); if (history.length > 20) history.shift();
    transcripts.push({ g, pore: p.a, xs: [p.x], ys: [p.y], ls: [0], L: 0, x: p.x, y: p.y, h: p.a, age: 0, life: rand(10, 13), ph: rand(0, 6.28), n, np });
  }
  function sampleTrail(t, s) {
    const ls = t.ls; if (s <= 0) return [t.xs[0], t.ys[0]];
    let lo = 0, hi = ls.length - 1;
    if (s >= ls[hi]) return [t.xs[hi], t.ys[hi]];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ls[m] < s) lo = m; else hi = m; }
    const f = (s - ls[lo]) / (ls[hi] - ls[lo] || 1);
    return [t.xs[lo] + (t.xs[hi] - t.xs[lo]) * f, t.ys[lo] + (t.ys[hi] - t.ys[lo]) * f];
  }

  function spawnIon(kind) {
    const cx = (kind === 'pump' ? pump : gate).fx * W;
    if (kind === 'pump') ions.push({ x: cx + rand(-3, 3), y: MEM + 80, vx: 0, vy: -95, free: false, dir: -1, age: 0, life: rand(4, 6), c: '#F2D06B' });
    else ions.push({ x: cx + rand(-3, 3), y: MEM - 80, vx: 0, vy: 110, free: false, dir: 1, age: 0, life: rand(4, 6), c: '#6FB3AE' });
  }

  function pathPt(s) {
    const ax = gate.fx * W + gate.px, ay = MEM + 82;
    let dx = ax - N.x, dy = ay - N.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const bx = N.x + dx * (N.r + 4), by = N.y + dy * (N.r + 4);
    const cx = (ax + bx) / 2 + 40, cy = Math.max(ay, by) + 20;
    const m = 1 - s;
    return [m * m * ax + 2 * m * s * cx + s * s * bx, m * m * ay + 2 * m * s * cy + s * s * by];
  }

  /* ---------- simulation ---------- */
  const ptr = { x: 0, y: 0, gx: 0, gy: 0, tgx: 0, tgy: 0, inside: false };
  function step(dt) {
    T += dt;
    ptr.gx += (ptr.tgx - ptr.gx) * Math.min(1, dt * 3);
    ptr.gy += (ptr.tgy - ptr.gy) * Math.min(1, dt * 3);

    // nucleus follows its target
    const k = Math.min(1, dt * 7);
    N.x += (N.tx - N.x) * k; N.y += (N.ty - N.y) * k;
    N.kick *= Math.exp(-dt * 3);
    N.pores = PORE_ANGLES.map((a) => ({ a, x: N.x + Math.cos(a) * (N.r - 4.5), y: N.y + Math.sin(a) * (N.r - 4.5) }));
    const pert = perturbation();
    const w = weights(pert.u, 0.2, 0), wt = w.reduce((a, b) => a + b, 0);
    locusGlow = locusGlow.map((g, i) => g + ((w[i] / wt) * (0.4 + pert.v) - g) * Math.min(1, dt * 4));
    const lo = levels(pert.u, 0.2, 0, pert.v), lp = levels(pert.uPred, 0.24, 0.04, pert.vPred);
    for (let g = 0; g < 5; g++) {
      if (transcripts.some((t) => t.g === g)) continue;
      cooldown[g] -= dt;
      if (cooldown[g] <= 0) { spawnTranscript(g, lo[g], lp[g]); cooldown[g] = rand(0.3, 1.5); }
    }

    // transcripts: a wandering head leaves a trail; beads ride the trail
    for (const t of transcripts) {
      t.age += dt;
      const sp = 40 * Math.exp(-t.age / 4) + 12;
      t.h += (Math.sin(t.age * 1.4 + t.ph) * 1.1 + (Math.random() - 0.5) * 2) * dt;
      let nx = t.x + Math.cos(t.h) * sp * dt, ny = t.y + Math.sin(t.h) * sp * dt;
      if (ny < MEM + 52) { ny = MEM + 52; t.h = -t.h; }
      if (nx < 12 || nx > W - 12) { nx = clamp(nx, 12, W - 12); t.h = Math.PI - t.h; }
      const dx = nx - N.x, dy = ny - N.y, d = Math.hypot(dx, dy);
      if (d < N.r + 12 && t.age > 0.9) { nx = N.x + dx / d * (N.r + 12); ny = N.y + dy / d * (N.r + 12); t.h = Math.atan2(dy, dx); }
      t.x = nx; t.y = ny;
      const li = t.xs.length - 1, seg = Math.hypot(nx - t.xs[li], ny - t.ys[li]);
      if (seg > 1.5) { t.xs.push(nx); t.ys.push(ny); t.L = t.ls[li] + seg; t.ls.push(t.L); }
    }
    transcripts = transcripts.filter((t) => t.age < t.life);

    // pump: baseline rate, boosted by a poke
    pump.boost *= Math.exp(-dt * 0.6);
    const pr = pump.rate * (1 + pump.boost * 6);
    pump.acc += pr * dt;
    while (pump.acc >= 1) { pump.acc -= 1; spawnIon('pump'); pump.squeeze = 1; }
    pump.squeeze *= Math.exp(-dt * 6);
    pump.label *= Math.exp(-dt * 0.5);
    // gate: opens when poked, leaks a little when shut
    gate.openT = Math.max(0, gate.openT - dt);
    gate.open += ((gate.openT > 0 ? 1 : 0) - gate.open) * Math.min(1, dt * 5);
    gate.acc += (0.15 + gate.open * 7) * dt;
    while (gate.acc >= 1) { gate.acc -= 1; spawnIon('gate'); }
    gate.label *= Math.exp(-dt * 0.5);

    for (const p of ions) {
      p.age += dt;
      if (!p.free) {
        p.y += p.vy * dt;
        if ((p.dir < 0 && p.y < MEM - 76) || (p.dir > 0 && p.y > MEM + 76)) { p.free = true; p.vx = rand(-40, 40); p.vy *= 0.5; }
      } else {
        p.vx += (Math.random() - 0.5) * 220 * dt; p.vy += (Math.random() - 0.5) * 220 * dt;
        p.vx *= Math.exp(-dt * 1.5); p.vy *= Math.exp(-dt * 1.5);
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.dir < 0) p.y = Math.min(p.y, MEM - 46); else p.y = Math.max(p.y, MEM + 46);
      }
    }
    ions = ions.filter((p) => p.age < p.life);

    // pathway: an open channel fires signals; each kinase lights up as one passes
    kinases.forEach((kn, i) => { const [x, y] = pathPt((i + 1) / 4); kn.fx = x / W; kn.hy = y; kn.P *= Math.exp(-dt * 0.45); });
    sigAcc += (0.12 + gate.open * 2.4) * dt;
    while (sigAcc >= 1) { sigAcc -= 1; sigs.push({ s: 0 }); }
    for (const g of sigs) {
      const before = g.s; g.s += dt * 0.5;
      kinases.forEach((kn, i) => { const at = (i + 1) / 4; if (before < at && g.s >= at) { kn.e = 1; kn.P = 1; } });
      if (g.s >= 1) { N.signal = Math.min(1.2, N.signal + 0.3); N.kick = 1; }
    }
    sigs = sigs.filter((g) => g.s < 1);
    N.signal *= Math.exp(-dt * 0.22);

    // floating proteins: spring home, tumble, get shoved by the nucleus
    for (const p of proteins.concat(channels, kinases)) {
      const hx = p.fx * W;
      let fx = -10 * p.px - 3 * p.vx, fy = -10 * p.py - 3 * p.vy;
      if (!p.kind && p.hy > MEM) {
        const dx = hx + p.px - N.x, dy = p.hy + p.py - N.y, d = Math.hypot(dx, dy) || 1, min = N.r + p.R + 12;
        if (d < min) { const f = (min - d) * 22; fx += dx / d * f; fy += dy / d * f; }
      }
      p.vx += fx * dt; p.vy += fy * dt;
      p.px += p.vx * dt; p.py += p.vy * dt;
      if (!p.kind) p.py = p.hy > MEM ? Math.max(p.py, MEM + 40 + p.R * 0.8 - p.hy) : Math.min(p.py, MEM - 40 - p.R * 0.8 - p.hy);
      p.e *= Math.exp(-dt * 2.4);
      p.a += p.w * dt * (1 + p.e * 8);
      p.hov += ((ptr.inside && hitBody(p, ptr.x, ptr.y) ? 1 : 0) - p.hov) * Math.min(1, dt * 8);
    }

    for (const d of dots) {
      d.x += Math.sin(T * 0.3 + d.r * 7) * 3 * dt + (Math.random() - 0.5) * 6 * dt;
      d.y += Math.cos(T * 0.25 + d.r * 5) * 3 * dt;
    }
    ripples = ripples.filter((r) => T - r.t0 < 3);
  }

  /* ---------- drawing ---------- */
  function memWave(x) {
    let w = 6 * Math.sin(x / 90 + T * 0.35);
    for (const r of ripples) {
      const dt = T - r.t0, front = Math.abs(x - r.x) - dt * 240;
      w += r.amp * Math.exp(-dt * 1.4) * Math.sin(front / 13) * Math.exp(-((front / 70) ** 2));
    }
    return w;
  }

  function drawBody(p, cx, cy, spread, open) {
    const tilt = 0.32 + ptr.gy * 0.35 + (p.col ? 0 : Math.sin(T * 0.2 + p.ph) * 0.15);
    const a = p.col ? Math.sin(T * 0.5 + p.ph) * 0.22 + ptr.gx * 0.3 : p.a + ptr.gx * 0.5;
    const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    const pr = p.proj;
    p.s.forEach((s, i) => {
      const x = s.x * spread + s.side * open, y = s.y * (p.col ? 1 : spread), z = s.z * spread;
      const x1 = x * ca - z * sa, z1 = x * sa + z * ca;
      const y1 = p.col ? y : y * ct - z1 * st, z2 = p.col ? z1 : y * st + z1 * ct;
      const k = 700 / (700 - z2);
      const o = pr[i] || (pr[i] = {});
      o.x = cx + x1 * k; o.y = cy + y1 * k; o.r = s.r * k; o.z = z2; o.f = s.f;
    });
    pr.sort((m, n) => m.z - n.z);
    const R = p.R || 50;
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK;
    for (const o of pr) {
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.2832);
      ctx.fillStyle = shade(o.f, clamp(Math.round(o.z / R * 4), -4, 4));
      ctx.fill(); ctx.stroke();
    }
  }

  function bodyPos(p) {
    const par = (p.depth || 0.5);
    return [p.fx * W + p.px + ptr.gx * 16 * par, p.hy + p.py + ptr.gy * 8 * par + (p.col || reduce ? 0 : Math.sin(T * 0.6 + p.ph) * 5)];
  }

  function drawNucleus() {
    const { x, y, r } = N;
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.arc(x, y, r + N.kick * 3, 0, 6.2832); ctx.fillStyle = '#E9D2CB'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r - 9, 0, 6.2832); ctx.fillStyle = '#F7EEE8'; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r - 10, 0, 6.2832); ctx.clip();
    ctx.strokeStyle = 'rgba(120,80,100,0.28)'; ctx.lineWidth = 3; ctx.lineJoin = ctx.lineCap = 'round';
    for (const c of chromatin) {
      ctx.beginPath();
      c.forEach(([u, v], i) => { const px = x + u * r, py = y + v * r + Math.sin(T * 0.4 + i * 0.3) * 1.5; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
      ctx.stroke();
    }
    // nucleolus
    ctx.beginPath(); ctx.arc(x + r * 0.08, y - r * 0.2, r * 0.17, 0, 6.2832);
    ctx.fillStyle = '#EBC9CF'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    // active loci: size tracks how strongly each gene is switched on
    LOCI.forEach(([u, v], i) => {
      const g = locusGlow[i];
      if (g < 0.04) return;
      const lx = x + u * r, ly = y + v * r;
      ctx.beginPath(); ctx.arc(lx, ly, 4 + g * 22 + Math.sin(T * 2 + i) * 1.2, 0, 6.2832);
      ctx.fillStyle = GENES[i]; ctx.globalAlpha = 0.25 + g * 0.5; ctx.fill(); ctx.globalAlpha = 1;
      ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
    });
    ctx.restore();
    // pores
    for (const p of N.pores) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, 6.2832);
      ctx.fillStyle = '#F3E4D4'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
    }
  }

  const BR = 7.5, BS = 12.5;
  function drawStrand(t, headS, ghost, alpha) {
    const pts = [];
    for (let k = 0; k < (ghost ? t.np : t.n); k++) {
      const s = headS - k * BS;
      if (s < 0) break;
      pts.push(sampleTrail(t, s));
    }
    if (!pts.length) return;
    ctx.globalAlpha = alpha;
    if (ghost) {
      ctx.setLineDash([3, 3]); ctx.lineWidth = 1.4; ctx.strokeStyle = GHOST[t.g];
      for (const [bx, by] of pts) { ctx.beginPath(); ctx.arc(bx, by, BR, 0, 6.2832); ctx.stroke(); }
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = GENES[t.g]; ctx.lineWidth = 4; ctx.lineJoin = ctx.lineCap = 'round';
      ctx.beginPath(); pts.forEach(([bx, by], i) => i ? ctx.lineTo(bx, by) : ctx.moveTo(bx, by)); ctx.stroke();
      for (let i = 0; i < pts.length; i++) {
        const [bx, by] = pts[i];
        ctx.beginPath(); ctx.arc(bx, by, BR, 0, 6.2832);
        ctx.fillStyle = shade(GENES[t.g], i % 2 ? -2 : 1); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function label(text, x, y, a) {
    if (a < 0.02) return;
    ctx.globalAlpha = a; ctx.fillStyle = INK; ctx.font = '16px Geist, "Helvetica Neue", Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(text, x, y); ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
    ctx.fillStyle = '#D6E8EE'; ctx.fillRect(0, 0, W, MEM);
    ctx.fillStyle = '#F3E4D4'; ctx.fillRect(0, MEM, W, H - MEM);

    ctx.fillStyle = INK; ctx.globalAlpha = 0.3;
    for (const d of dots) {
      const x = ((d.x % W) + W) % W, y = d.y;
      if (y > 180 && y < 280) continue;
      ctx.beginPath(); ctx.arc(x, y, d.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const p of proteins) if (p.hy < MEM) { const [x, y] = bodyPos(p); drawBody(p, x, y, 1 + p.e * 0.5 + p.hov * 0.05, 0); }

    // lipid bilayer
    ctx.strokeStyle = '#D2B86A'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const x of lipids) {
      const w = memWave(x);
      ctx.moveTo(x - 3, MEM - 17 + w); ctx.lineTo(x - 3, MEM - 1 + w);
      ctx.moveTo(x + 3, MEM + 3 + w); ctx.lineTo(x + 3, MEM + 19 + w);
    }
    ctx.stroke();
    ctx.fillStyle = '#EBB54E'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    for (const x of lipids) {
      const w = memWave(x);
      for (const y of [MEM - 25 + w, MEM + 27 + w]) { ctx.beginPath(); ctx.arc(x, y, 8, 0, 6.2832); ctx.fill(); ctx.stroke(); }
    }

    // ions under the channels so they appear to pass through the pore
    for (const p of ions) {
      const a = Math.min(1, (p.life - p.age) / 1.2, p.age * 4);
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(p.x, p.y, 3.6, 0, 6.2832);
      ctx.fillStyle = p.c; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    { const [x, y] = bodyPos(pump); drawBody(pump, x, y, 1 + pump.e * 0.25, 4 + pump.squeeze * -5 + pump.hov * 2); }
    { const [x, y] = bodyPos(gate); drawBody(gate, x, y, 1 + gate.e * 0.25, gate.open * 11 + gate.hov * 2); }

    drawNucleus();
    ctx.save();
    ctx.strokeStyle = INK; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.setLineDash([0.1, 7]);
    ctx.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = pathPt(i / 24); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    ctx.restore();
    for (const kn of kinases) {
      const [x, y] = bodyPos(kn); drawBody(kn, x, y, 1 + kn.e * 0.4 + kn.hov * 0.08, 0);
      if (kn.P > 0.03) { ctx.globalAlpha = kn.P; ctx.beginPath(); ctx.arc(x + 13, y - 13, 5.5, 0, 6.2832); ctx.fillStyle = '#EBB54E'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.globalAlpha = 1; }
    }
    for (const g of sigs) {
      const [x, y] = pathPt(g.s);
      ctx.beginPath(); ctx.arc(x, y, 10, 0, 6.2832); ctx.fillStyle = 'rgba(242,208,107,0.35)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.2832); ctx.fillStyle = '#F2D06B'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
    }
    for (const p of proteins) if (p.hy > MEM) { const [x, y] = bodyPos(p); drawBody(p, x, y, 1 + p.e * 0.5 + p.hov * 0.05, 0); }

    const LAG = 50;
    for (const t of transcripts) {
      const a = Math.min(1, (t.life - t.age) / 1.2);
      drawStrand(t, t.L, false, a);
    }

    const pr = pump.rate * (1 + pump.boost * 6);
    label(`${pr.toFixed(1)} ions / s`, pump.fx * W, MEM - 92, pump.label);
    label(gate.openT > 0 ? 'open' : 'closed', gate.fx * W, MEM - 92, gate.label);

  }

  /* ---------- interaction ---------- */
  function hitBody(p, x, y) {
    const [bx, by] = bodyPos(p);
    if (p.col) return Math.abs(x - bx) < 52 && Math.abs(y - by) < 74;
    return Math.hypot(x - bx, y - by) < p.R + 10;
  }
  const inNucleus = (x, y) => Math.hypot(x - N.x, y - N.y) < N.r && y > MEM + 40;
  const toLocal = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / S, (e.clientY - r.top) / S]; };

  function poke(x, y) {
    for (const c of channels) if (hitBody(c, x, y)) {
      c.e = 1; c.vx += rand(-60, 60);
      if (c === pump) { pump.boost = 1; pump.label = 1; }
      else { gate.openT = gate.openT > 0 ? 0 : 3; gate.label = 1; }
      return true;
    }
    for (let i = 0; i < kinases.length; i++) if (hitBody(kinases[i], x, y)) {
      kinases[i].e = 1; kinases[i].P = 1; sigs.push({ s: (i + 1) / 4 }); return true;
    }
    for (const p of proteins) if (hitBody(p, x, y)) {
      const [bx, by] = bodyPos(p), d = Math.hypot(bx - x, by - y) || 1;
      p.vx += (bx - x) / d * 170; p.vy += (by - y) / d * 170; p.e = 1;
      return true;
    }
    if (Math.abs(y - MEM - memWave(x)) < 36) { ripples.push({ x, t0: T, amp: 9 }); return true; }
    if (inNucleus(x, y)) { N.kick = 1; cooldown.fill(0); return true; }
    return false;
  }

  function moveNucleus(x, top) {
    N.tx = clamp(x, W * 0.14, W * 0.86);
    N.ty = clamp(top, 285, 400) + N.r;
  }

  // dragged proteins stay where they are dropped; channels slide along the membrane
  function moveBody(d, x, y) {
    const b = d.body, now = performance.now(), dt = Math.max(1, now - d.lt) / 1000;
    d.vx = (x - d.lx) / dt; d.vy = (y - d.ly) / dt; d.lx = x; d.ly = y; d.lt = now;
    cv.style.cursor = 'grabbing';
    let nx = clamp(x + d.ox, 30, W - 30), ny = y + d.oy;
    if (b.col) {
      const other = b === pump ? gate : pump;
      if (Math.abs(nx - other.fx * W) < 130) nx = other.fx * W + (nx < other.fx * W ? -130 : 130);
      b.fx = clamp(nx, 60, W - 60) / W; buildLipids();
    } else {
      ny = b.hy < MEM ? clamp(ny, b.R * 0.7, MEM - 40 - b.R * 0.8) : clamp(ny, MEM + 40 + b.R * 0.8, H - 10);
      b.fx = nx / W; b.hy = ny; b.px = b.py = 0; b.vx = b.vy = 0;
    }
    b.e = Math.max(b.e, 0.25);
    kickStatic();
  }

  let drag = null, down = null;
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = toLocal(e);
    down = { x, y, moved: false };
    const grab = channels.concat(proteins).find((p) => hitBody(p, x, y));
    if (grab) { drag = { body: grab, ox: grab.fx * W - x, oy: grab.hy - y, lx: x, ly: y, lt: performance.now(), vx: 0, vy: 0 }; cv.setPointerCapture(e.pointerId); }
    else if (inNucleus(x, y)) { drag = { dx: N.tx - x, dy: N.ty - y }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; }
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = toLocal(e);
    ptr.x = x; ptr.y = y; ptr.inside = true;
    ptr.tgx = clamp(x / W - 0.5, -0.5, 0.5); ptr.tgy = clamp(y / H - 0.5, -0.5, 0.5);
    if (down && Math.hypot(x - down.x, y - down.y) > 5) down.moved = true;
    if (drag && drag.body) { if (down && down.moved) moveBody(drag, x, y); return; }
    if (drag) { moveNucleus(x + drag.dx, y + drag.dy - N.r); kickStatic(); return; }
    if (e.pointerType === 'mouse') {
      const over = (inNucleus(x, y) || channels.concat(proteins).some((p) => hitBody(p, x, y))) ? 'grab' : (kinases.some((p) => hitBody(p, x, y)) || Math.abs(y - MEM) < 36) ? 'pointer' : 'default';
      cv.style.cursor = over;
    }
  });
  const end = (e) => {
    if (down && !down.moved && e.type === 'pointerup') {
      const [x, y] = toLocal(e);
      if (!poke(x, y) && y > MEM + 40) moveNucleus(x, y + 10); // tap empty cytoplasm: the nucleus moves there
      kickStatic();
    }
    else if (drag && drag.body && !drag.body.col) { drag.body.vx = clamp(drag.vx, -600, 600) * 0.4; drag.body.vy = clamp(drag.vy, -600, 600) * 0.4; drag.body.e = 0.6; }
    drag = null; down = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => { ptr.inside = false; ptr.tgx = ptr.tgy = 0; });
  cv.addEventListener('keydown', (e) => {
    const m = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] }[e.key];
    if (!m) return;
    e.preventDefault();
    moveNucleus(N.tx + m[0], N.ty - N.r + m[1]);
    kickStatic();
  });

  /* ---------- loop, with pausing off-screen and a still mode for reduced motion ---------- */
  function prewarm(sec) { for (let i = 0; i < sec * 30; i++) step(1 / 30); }
  let staticPending = false;
  function kickStatic() { // reduced motion: rebuild a settled scene instead of animating
    if (!reduce || staticPending) return;
    staticPending = true;
    requestAnimationFrame(() => {
      staticPending = false;
      N.x = N.tx; N.y = N.ty; transcripts = []; ions = []; history.length = 0;
      seedStill(); draw();
    });
  }
  function seedStill() { prewarm(6); }

  let running = false, visible = true, last = 0;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    step(dt); draw();
    requestAnimationFrame(loop);
  }
  function setRunning() {
    const want = !reduce && visible && !document.hidden;
    if (want && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
    if (!want) running = false;
  }
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; setRunning(); }).observe(cv);
  document.addEventListener('visibilitychange', setRunning);
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layout(); if (reduce) draw(); }, 100); });

  layout();
  prewarm(6);
  draw();
  setRunning();
})();
